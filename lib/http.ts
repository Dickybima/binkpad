import { NextResponse } from "next/server";
import { MarketError } from "./market";

export async function respond<T>(work: () => Promise<T>) {
  try {
    return NextResponse.json(await work());
  } catch (e) {
    if (e instanceof MarketError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
