import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { Voting } from "../../target/types/voting";

export async function createCandidate(
  program: Program<Voting>,
  signer: anchor.web3.PublicKey,
  pollId: anchor.BN,
  pollPda: anchor.web3.PublicKey,
  name: string
) {
  const [candidatePda] = anchor.web3.PublicKey.findProgramAddressSync(
    [
      Buffer.from("candidate"),
      pollId.toArrayLike(Buffer, "be", 8),
      Buffer.from(name, "utf8"),
    ],
    program.programId
  );

  await program.methods
    .initializeCandidate(pollId, name)
    .accountsStrict({
      signer,
      poll: pollPda,
      candidate: candidatePda,
      systemProgram: anchor.web3.SystemProgram.programId,
    })
    .rpc();

  const candidate =  await program.account.candidate.fetch(candidatePda);

  return { candidate, candidatePda }
}
