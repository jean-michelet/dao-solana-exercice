import * as anchor from "@coral-xyz/anchor";

export function randomId() {
  return new anchor.BN(Date.now() % 1_000_000);
}
