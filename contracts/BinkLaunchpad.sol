// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {IPoolManager} from "@uniswap/v4-core/src/interfaces/IPoolManager.sol";
import {IUnlockCallback} from "@uniswap/v4-core/src/interfaces/callback/IUnlockCallback.sol";
import {IHooks} from "@uniswap/v4-core/src/interfaces/IHooks.sol";
import {PoolKey} from "@uniswap/v4-core/src/types/PoolKey.sol";
import {PoolId, PoolIdLibrary} from "@uniswap/v4-core/src/types/PoolId.sol";
import {Currency} from "@uniswap/v4-core/src/types/Currency.sol";
import {BalanceDelta} from "@uniswap/v4-core/src/types/BalanceDelta.sol";
import {ModifyLiquidityParams, SwapParams} from "@uniswap/v4-core/src/types/PoolOperation.sol";
import {TickMath} from "@uniswap/v4-core/src/libraries/TickMath.sol";
import {FullMath} from "@uniswap/v4-core/src/libraries/FullMath.sol";
import {FixedPoint96} from "@uniswap/v4-core/src/libraries/FixedPoint96.sol";
import {Hooks} from "@uniswap/v4-core/src/libraries/Hooks.sol";
import {SafeCast} from "@uniswap/v4-core/src/libraries/SafeCast.sol";
import {BeforeSwapDelta, BeforeSwapDeltaLibrary, toBeforeSwapDelta} from "@uniswap/v4-core/src/types/BeforeSwapDelta.sol";
import {StateLibrary} from "@uniswap/v4-core/src/libraries/StateLibrary.sol";
import {BinkToken} from "./BinkToken.sol";

/// @title Bink launchpad
/// @notice Each launch creates a token and puts its whole supply into a new Uniswap v4 pool paired
/// with the native coin. This contract owns the liquidity position and has no code path that removes
/// liquidity, so it stays locked forever. There is no admin control over launched tokens or their pools.
///
/// The contract is also the hook of every pool it opens. It charges the trading fee in the native
/// coin on buys and sells alike, so nobody is ever paid in the launched token. Fees are held as
/// native claims inside the pool manager until they are paid out.
contract BinkLaunchpad is IUnlockCallback {
    using PoolIdLibrary for PoolKey;
    using StateLibrary for IPoolManager;
    using SafeCast for uint256;
    using SafeCast for int256;

    struct Launch {
        address token;
        uint40 createdAt;
        uint24 fee;
        address creator;
        address feeRecipient;
        address metadata;
    }

    struct LaunchView {
        address token;
        address creator;
        address feeRecipient;
        uint256 createdAt;
        uint24 fee;
        uint160 sqrtPriceX96;
        string name;
        string symbol;
    }

    int24 public constant TICK_SPACING = 200;
    /// @notice Opening price: about 33.2 million tokens per native coin, a fully diluted value near 30 coins.
    int24 public constant START_TICK = 173_200;
    int24 private constant MIN_TICK = -887_200;
    uint256 public constant TREASURY_SHARE_BPS = 2_000;
    uint256 public constant MAX_METADATA = 24_000;

    IPoolManager public immutable poolManager;
    /// @dev Liquidity of every launch position. The same supply and range always give the same number.
    uint128 public immutable launchLiquidity;

    address public treasury;
    uint256 public treasuryBalance;
    /// @notice What `collect` would pay a token's fee recipient right now.
    mapping(address token => uint256) public claimable;

    Launch[] private _launches;
    /// @dev One based, so zero means "not launched here".
    mapping(address token => uint256) private _index;

    uint256 private _lock = 1;

    event Launched(address indexed token, address indexed creator, address feeRecipient, uint24 fee, bytes32 poolId);
    event FeesCollected(address indexed token, address indexed recipient, uint256 amount);
    event FeeRecipientChanged(address indexed token, address indexed recipient);
    event TreasuryChanged(address indexed treasury);

    error NotPoolManager();
    error NotAllowed();
    error BadName();
    error BadSymbol();
    error BadFee();
    error BadMetadata();
    error ZeroAddress();
    error UnknownToken();
    error TransferFailed();
    error PartialFill();
    error Reentered();

    modifier nonReentrant() {
        if (_lock != 1) revert Reentered();
        _lock = 2;
        _;
        _lock = 1;
    }

    constructor(IPoolManager poolManager_, address treasury_) {
        if (address(poolManager_) == address(0) || treasury_ == address(0)) revert ZeroAddress();
        Hooks.validateHookPermissions(
            IHooks(address(this)),
            Hooks.Permissions({
                beforeInitialize: true,
                afterInitialize: false,
                beforeAddLiquidity: false,
                afterAddLiquidity: false,
                beforeRemoveLiquidity: false,
                afterRemoveLiquidity: false,
                beforeSwap: true,
                afterSwap: true,
                beforeDonate: false,
                afterDonate: false,
                beforeSwapReturnDelta: true,
                afterSwapReturnDelta: true,
                afterAddLiquidityReturnDelta: false,
                afterRemoveLiquidityReturnDelta: false
            })
        );
        poolManager = poolManager_;
        treasury = treasury_;
        // The start price sits on the upper edge of the range, so the position holds only the token.
        launchLiquidity = uint128(
            FullMath.mulDiv(
                1_000_000_000e18,
                FixedPoint96.Q96,
                TickMath.getSqrtPriceAtTick(START_TICK) - TickMath.getSqrtPriceAtTick(MIN_TICK)
            )
        );
        emit TreasuryChanged(treasury_);
    }

    modifier onlyPoolManager() {
        if (msg.sender != address(poolManager)) revert NotPoolManager();
        _;
    }

    // ------------------------------------------------------------------ launch

    /// @notice Creates a token and its pool. Any native coin sent buys tokens for the caller in the
    /// same transaction, before anyone else can trade.
    /// @param salt Random value. It keeps the token address unpredictable, so nobody can open its pool first.
    function launch(
        string calldata name,
        string calldata symbol,
        bytes calldata metadata,
        address feeRecipient,
        uint24 fee,
        bytes32 salt
    ) external payable nonReentrant returns (address token) {
        if (bytes(name).length == 0 || bytes(name).length > 64) revert BadName();
        if (bytes(symbol).length == 0 || bytes(symbol).length > 32) revert BadSymbol();
        if (fee != 10_000 && fee != 20_000 && fee != 30_000 && fee != 50_000 && fee != 100_000) revert BadFee();
        if (metadata.length > MAX_METADATA) revert BadMetadata();
        if (feeRecipient == address(0)) revert ZeroAddress();

        token = address(new BinkToken{salt: keccak256(abi.encode(msg.sender, salt))}(name, symbol));
        _launches.push(
            Launch({
                token: token,
                createdAt: uint40(block.timestamp),
                fee: fee,
                creator: msg.sender,
                feeRecipient: feeRecipient,
                metadata: _store(metadata)
            })
        );
        _index[token] = _launches.length;

        PoolKey memory key = _key(token);
        poolManager.initialize(key, TickMath.getSqrtPriceAtTick(START_TICK));
        emit Launched(token, msg.sender, feeRecipient, fee, PoolId.unwrap(key.toId()));

        uint256 spent = abi.decode(poolManager.unlock(abi.encode(true, token, msg.sender, msg.value)), (uint256));
        if (msg.value > spent) {
            (bool ok,) = msg.sender.call{value: msg.value - spent}("");
            if (!ok) revert TransferFailed();
        }
    }

    // -------------------------------------------------------------------- fees

    /// @notice Pays out a token's trading fees in the native coin. Anyone may call it; the money only
    /// goes to the fee recipient.
    function collect(address token) external nonReentrant returns (uint256 amount) {
        address recipient = _get(token).feeRecipient;
        amount = claimable[token];
        claimable[token] = 0;
        emit FeesCollected(token, recipient, amount);
        _payOut(recipient, amount);
    }

    /// @notice Only the current recipient can hand the fee stream to someone else.
    function setFeeRecipient(address token, address recipient) external {
        Launch storage item = _get(token);
        if (msg.sender != item.feeRecipient) revert NotAllowed();
        if (recipient == address(0)) revert ZeroAddress();
        item.feeRecipient = recipient;
        emit FeeRecipientChanged(token, recipient);
    }

    function setTreasury(address treasury_) external {
        if (msg.sender != treasury) revert NotAllowed();
        if (treasury_ == address(0)) revert ZeroAddress();
        treasury = treasury_;
        emit TreasuryChanged(treasury_);
    }

    /// @notice Pays the treasury its share. Anyone may call it.
    function withdrawTreasury() external nonReentrant {
        uint256 amount = treasuryBalance;
        treasuryBalance = 0;
        _payOut(treasury, amount);
    }

    // ------------------------------------------------------------------- hooks
    // The pool manager skips these when this contract itself is the caller.

    /// @dev Only this contract may open pools that use this hook.
    function beforeInitialize(address, PoolKey calldata, uint160) external pure returns (bytes4) {
        revert NotAllowed();
    }

    /// @dev Handles swaps whose fixed amount is in the native coin: buys by input, sells by output.
    function beforeSwap(address, PoolKey calldata key, SwapParams calldata params, bytes calldata)
        external
        onlyPoolManager
        returns (bytes4, BeforeSwapDelta, uint24)
    {
        if (!_nativeIsSpecified(params)) return (IHooks.beforeSwap.selector, BeforeSwapDeltaLibrary.ZERO_DELTA, 0);
        address token = Currency.unwrap(key.currency1);
        uint256 fee = _specifiedFee(params.amountSpecified, _get(token).fee);
        _charge(token, fee);
        return (IHooks.beforeSwap.selector, toBeforeSwapDelta(fee.toInt128(), 0), 0);
    }

    /// @dev Handles swaps whose fixed amount is in the token: sells by input, buys by output.
    function afterSwap(address, PoolKey calldata key, SwapParams calldata params, BalanceDelta delta, bytes calldata)
        external
        onlyPoolManager
        returns (bytes4, int128)
    {
        address token = Currency.unwrap(key.currency1);
        uint24 rate = _get(token).fee;
        if (_nativeIsSpecified(params)) {
            // The fee was charged on the full amount, so the pool must have traded the full amount.
            int256 want = params.amountSpecified + int256(_specifiedFee(params.amountSpecified, rate));
            if (delta.amount0() != want) revert PartialFill();
            return (IHooks.afterSwap.selector, 0);
        }
        int256 native = delta.amount0();
        uint256 fee = native > 0 ? _feeWithin(uint256(native), rate) : _feeOnTop(uint256(-native), rate);
        _charge(token, fee);
        return (IHooks.afterSwap.selector, fee.toInt128());
    }

    // ------------------------------------------------------------- pool manager

    function unlockCallback(bytes calldata data) external onlyPoolManager returns (bytes memory) {
        (bool isLaunch, address token, address account, uint256 value) =
            abi.decode(data, (bool, address, address, uint256));

        if (!isLaunch) {
            // Turn native claims held here back into coins for the account.
            poolManager.burn(address(this), 0, value);
            poolManager.take(Currency.wrap(address(0)), account, value);
            return "";
        }

        // The only liquidity change in this contract, and it only ever adds.
        PoolKey memory key = _key(token);
        (BalanceDelta delta,) = poolManager.modifyLiquidity(
            key,
            ModifyLiquidityParams({
                tickLower: MIN_TICK,
                tickUpper: START_TICK,
                liquidityDelta: int256(uint256(launchLiquidity)),
                salt: 0
            }),
            ""
        );
        poolManager.sync(key.currency1);
        BinkToken(token).transfer(address(poolManager), uint256(-int256(delta.amount1())));
        poolManager.settle();

        if (value == 0) return abi.encode(uint256(0));
        // Hooks do not run for this contract's own swap, so the first buy is charged here.
        uint256 fee = _feeWithin(value, _get(token).fee);
        BalanceDelta bought = poolManager.swap(
            key,
            SwapParams({
                zeroForOne: true,
                amountSpecified: -int256(value - fee),
                sqrtPriceLimitX96: TickMath.MIN_SQRT_PRICE + 1
            }),
            ""
        );
        _charge(token, fee);
        uint256 spent = uint256(-int256(bought.amount0())) + fee;
        poolManager.sync(key.currency0);
        poolManager.settle{value: spent}();
        poolManager.take(key.currency1, account, uint256(uint128(bought.amount1())));
        return abi.encode(spent);
    }

    // ------------------------------------------------------------------- views

    function count() external view returns (uint256) {
        return _launches.length;
    }

    /// @notice Newest first. `skip` counts from the latest launch.
    function latest(uint256 skip, uint256 limit) external view returns (LaunchView[] memory out) {
        uint256 total = _launches.length;
        if (skip >= total) return out;
        uint256 left = total - skip;
        if (limit > left) limit = left;
        out = new LaunchView[](limit);
        for (uint256 i; i < limit; ++i) {
            out[i] = _view(_launches[left - 1 - i]);
        }
    }

    function get(address token) external view returns (LaunchView memory) {
        return _view(_get(token));
    }

    /// @notice The metadata given at launch, stored on chain permanently.
    function metadataOf(address token) external view returns (bytes memory) {
        bytes memory code = _get(token).metadata.code;
        // Drop the leading STOP byte that keeps the data from ever running.
        assembly ("memory-safe") {
            let size := sub(mload(code), 1)
            code := add(code, 1)
            mstore(code, size)
        }
        return code;
    }

    function poolIdOf(address token) external view returns (bytes32) {
        _get(token);
        return PoolId.unwrap(_key(token).toId());
    }

    // ---------------------------------------------------------------- internal

    function _get(address token) private view returns (Launch storage) {
        uint256 i = _index[token];
        if (i == 0) revert UnknownToken();
        return _launches[i - 1];
    }

    function _view(Launch storage item) private view returns (LaunchView memory) {
        (uint160 sqrtPriceX96,,,) = poolManager.getSlot0(_key(item.token).toId());
        return LaunchView({
            token: item.token,
            creator: item.creator,
            feeRecipient: item.feeRecipient,
            createdAt: item.createdAt,
            fee: item.fee,
            sqrtPriceX96: sqrtPriceX96,
            name: BinkToken(item.token).name(),
            symbol: BinkToken(item.token).symbol()
        });
    }

    function _key(address token) private view returns (PoolKey memory) {
        return PoolKey({
            currency0: Currency.wrap(address(0)),
            currency1: Currency.wrap(token),
            fee: 0,
            tickSpacing: TICK_SPACING,
            hooks: IHooks(address(this))
        });
    }

    /// @dev Writes data as contract code, far cheaper than storage slots.
    function _store(bytes calldata data) private returns (address pointer) {
        bytes memory init = abi.encodePacked(hex"61", uint16(data.length + 1), hex"80600a3d393df300", data);
        assembly ("memory-safe") {
            pointer := create(0, add(init, 32), mload(init))
        }
        if (pointer == address(0)) revert BadMetadata();
    }

    /// @dev True when the swap's fixed amount is the native side.
    function _nativeIsSpecified(SwapParams calldata params) private pure returns (bool) {
        return (params.amountSpecified < 0) == params.zeroForOne;
    }

    /// @dev Fee taken out of an amount that already includes it.
    function _feeWithin(uint256 amount, uint24 rate) private pure returns (uint256) {
        return (amount * rate) / 1_000_000;
    }

    /// @dev Fee added to an amount, sized so it is `rate` of the new total.
    function _feeOnTop(uint256 amount, uint24 rate) private pure returns (uint256) {
        return (amount * rate) / (1_000_000 - rate);
    }

    function _specifiedFee(int256 amount, uint24 rate) private pure returns (uint256) {
        return amount < 0 ? _feeWithin(uint256(-amount), rate) : _feeOnTop(uint256(amount), rate);
    }

    /// @dev Books a fee and takes it as native claims in the pool manager.
    function _charge(address token, uint256 fee) private {
        uint256 cut = (fee * TREASURY_SHARE_BPS) / 10_000;
        treasuryBalance += cut;
        claimable[token] += fee - cut;
        poolManager.mint(address(this), 0, fee);
    }

    function _payOut(address to, uint256 amount) private {
        if (amount > 0) poolManager.unlock(abi.encode(false, address(0), to, amount));
    }
}
