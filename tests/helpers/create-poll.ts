import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { Voting } from "../../target/types/voting";

export async function createPoll(
  program: Program<Voting>,
  signer: anchor.web3.PublicKey,
  pollId: anchor.BN,
  start: number,
  end: number
) {
  const [pollPda] = anchor.web3.PublicKey.findProgramAddressSync(
    [Buffer.from("account"), pollId.toArrayLike(Buffer, "be", 8)],
    program.programId
  );

  await program.methods
    .initializePoll(pollId, "A test description", new anchor.BN(start), new anchor.BN(end))
    .accountsStrict({
      signer,
      poll: pollPda,
      systemProgram: anchor.web3.SystemProgram.programId,
    })
    .rpc();

  const poll = await program.account.poll.fetch(pollPda);

  return { pollPda, poll };
}
