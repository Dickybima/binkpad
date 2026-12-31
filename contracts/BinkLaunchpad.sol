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
import {FixedPoint128} from "@uniswap/v4-core/src/libraries/FixedPoint128.sol";
import {StateLibrary} from "@uniswap/v4-core/src/libraries/StateLibrary.sol";
import {BinkToken} from "./BinkToken.sol";

/// @title Bink launchpad
/// @notice Each launch creates a token and puts its whole supply into a new Uniswap v4 pool paired
/// with the native coin. This contract owns the liquidity position and has no code path that removes
/// liquidity, so it stays locked forever. Only trading fees can leave, split between the token's fee
/// recipient and the treasury. There is no admin control over launched tokens or their pools.
contract BinkLaunchpad is IUnlockCallback {
    using PoolIdLibrary for PoolKey;
    using StateLibrary for IPoolManager;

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
    mapping(address currency => uint256) public treasuryBalance;

    Launch[] private _launches;
    /// @dev One based, so zero means "not launched here".
    mapping(address token => uint256) private _index;

    uint256 private _lock = 1;

    event Launched(address indexed token, address indexed creator, address feeRecipient, uint24 fee, bytes32 poolId);
    event FeesCollected(address indexed token, address indexed recipient, uint256 nativeAmount, uint256 tokenAmount);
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
    error Reentered();

    modifier nonReentrant() {
        if (_lock != 1) revert Reentered();
        _lock = 2;
        _;
        _lock = 1;
    }

    constructor(IPoolManager poolManager_, address treasury_) {
        if (address(poolManager_) == address(0) || treasury_ == address(0)) revert ZeroAddress();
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

    receive() external payable {
        if (msg.sender != address(poolManager)) revert NotPoolManager();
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

        PoolKey memory key = _key(token, fee);
        poolManager.initialize(key, TickMath.getSqrtPriceAtTick(START_TICK));
        emit Launched(token, msg.sender, feeRecipient, fee, PoolId.unwrap(key.toId()));

        uint256 spent = abi.decode(poolManager.unlock(abi.encode(true, key, msg.sender, msg.value)), (uint256));
        if (msg.value > spent) _send(address(0), msg.sender, msg.value - spent);
    }

    // -------------------------------------------------------------------- fees

    /// @notice Pays out a token's trading fees. Anyone may call it; the money only goes to the
    /// fee recipient and the treasury balance.
    function collect(address token) external nonReentrant returns (uint256 nativeAmount, uint256 tokenAmount) {
        Launch storage item = _get(token);
        (uint256 fee0, uint256 fee1) =
            abi.decode(poolManager.unlock(abi.encode(false, _key(token, item.fee), address(0), 0)), (uint256, uint256));

        uint256 cut0 = (fee0 * TREASURY_SHARE_BPS) / 10_000;
        uint256 cut1 = (fee1 * TREASURY_SHARE_BPS) / 10_000;
        treasuryBalance[address(0)] += cut0;
        treasuryBalance[token] += cut1;
        nativeAmount = fee0 - cut0;
        tokenAmount = fee1 - cut1;

        address recipient = item.feeRecipient;
        emit FeesCollected(token, recipient, nativeAmount, tokenAmount);
        _send(token, recipient, tokenAmount);
        _send(address(0), recipient, nativeAmount);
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

    /// @param currency The zero address for the native coin, or a launched token.
    function withdrawTreasury(address currency) external nonReentrant {
        uint256 amount = treasuryBalance[currency];
        treasuryBalance[currency] = 0;
        _send(currency, treasury, amount);
    }

    // ------------------------------------------------------------- pool manager

    function unlockCallback(bytes calldata data) external returns (bytes memory) {
        if (msg.sender != address(poolManager)) revert NotPoolManager();
        (bool isLaunch, PoolKey memory key, address buyer, uint256 value) =
            abi.decode(data, (bool, PoolKey, address, uint256));

        // Fee collection is a zero sized change to the position. Nothing here ever passes a negative one.
        (BalanceDelta delta,) = poolManager.modifyLiquidity(
            key,
            ModifyLiquidityParams({
                tickLower: MIN_TICK,
                tickUpper: START_TICK,
                liquidityDelta: isLaunch ? int256(uint256(launchLiquidity)) : int256(0),
                salt: 0
            }),
            ""
        );

        if (!isLaunch) {
            uint256 fee0 = uint256(uint128(delta.amount0()));
            uint256 fee1 = uint256(uint128(delta.amount1()));
            if (fee0 > 0) poolManager.take(key.currency0, address(this), fee0);
            if (fee1 > 0) poolManager.take(key.currency1, address(this), fee1);
            return abi.encode(fee0, fee1);
        }

        poolManager.sync(key.currency1);
        BinkToken(Currency.unwrap(key.currency1)).transfer(address(poolManager), uint256(-int256(delta.amount1())));
        poolManager.settle();

        if (value == 0) return abi.encode(uint256(0));
        BalanceDelta bought = poolManager.swap(
            key,
            SwapParams({zeroForOne: true, amountSpecified: -int256(value), sqrtPriceLimitX96: TickMath.MIN_SQRT_PRICE + 1}),
            ""
        );
        uint256 spent = uint256(-int256(bought.amount0()));
        poolManager.sync(key.currency0);
        poolManager.settle{value: spent}();
        poolManager.take(key.currency1, buyer, uint256(uint128(bought.amount1())));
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
        return PoolId.unwrap(_key(token, _get(token).fee).toId());
    }

    /// @notice What the fee recipient would receive from `collect` right now.
    function claimable(address token) external view returns (uint256 nativeAmount, uint256 tokenAmount) {
        PoolId id = _key(token, _get(token).fee).toId();
        (uint256 now0, uint256 now1) = poolManager.getFeeGrowthInside(id, MIN_TICK, START_TICK);
        (uint128 liquidity, uint256 last0, uint256 last1) =
            poolManager.getPositionInfo(id, address(this), MIN_TICK, START_TICK, 0);
        // Fee growth counters are allowed to wrap.
        unchecked {
            nativeAmount = FullMath.mulDiv(now0 - last0, liquidity, FixedPoint128.Q128);
            tokenAmount = FullMath.mulDiv(now1 - last1, liquidity, FixedPoint128.Q128);
        }
        nativeAmount -= (nativeAmount * TREASURY_SHARE_BPS) / 10_000;
        tokenAmount -= (tokenAmount * TREASURY_SHARE_BPS) / 10_000;
    }

    // ---------------------------------------------------------------- internal

    function _get(address token) private view returns (Launch storage) {
        uint256 i = _index[token];
        if (i == 0) revert UnknownToken();
        return _launches[i - 1];
    }

    function _view(Launch storage item) private view returns (LaunchView memory) {
        (uint160 sqrtPriceX96,,,) = poolManager.getSlot0(_key(item.token, item.fee).toId());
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

    function _key(address token, uint24 fee) private pure returns (PoolKey memory) {
        return PoolKey({
            currency0: Currency.wrap(address(0)),
            currency1: Currency.wrap(token),
            fee: fee,
            tickSpacing: TICK_SPACING,
            hooks: IHooks(address(0))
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

    function _send(address currency, address to, uint256 amount) private {
        if (amount == 0) return;
        if (currency == address(0)) {
            (bool ok,) = to.call{value: amount}("");
            if (!ok) revert TransferFailed();
        } else {
            BinkToken(currency).transfer(to, amount);
        }
    }
}
