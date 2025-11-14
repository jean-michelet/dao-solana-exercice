import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { Voting } from "../target/types/voting";
import { describe, it, TestContext } from "node:test";
import { createPoll } from "./helpers/create-poll";
import { createCandidate } from "./helpers/create-candidate";
import { randomId } from "./helpers/random-id";
import { toSolanaTimestamp } from "./helpers/solana-timestamp";

describe("voting", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.Voting as Program<Voting>;
  const signer = provider.wallet.publicKey;

  it("initializes a poll", async (t: TestContext) => {
    const pollId = randomId();

    const now = toSolanaTimestamp(Date.now());
    const { poll } = await createPoll(program, signer, pollId, now, now + 3600);

    t.assert.strictEqual(poll.id.toNumber(), pollId.toNumber());
    t.assert.strictEqual(poll.description, "A test description");
    t.assert.strictEqual(poll.index.toNumber(), 0);
    t.assert.strictEqual(poll.candidateAmount.toNumber(), 0);
  });

  it("initializes a candidate", async (t: TestContext) => {
    const pollId = randomId();

    const now = toSolanaTimestamp(Date.now());
    const { pollPda } = await createPoll(
      program,
      signer,
      pollId,
      now,
      now + 3600
    );

    const { candidate } = await createCandidate(
      program,
      signer,
      pollId,
      pollPda,
      "Alice"
    );

    t.assert.strictEqual(candidate.pollId.toNumber(), pollId.toNumber());
    t.assert.strictEqual(candidate.name, "Alice");
    t.assert.strictEqual(candidate.vote.toNumber(), 0);

    const poll = await program.account.poll.fetch(pollPda);
    t.assert.strictEqual(poll.candidateAmount.toNumber(), 1);
  });

  it("vote for a candidate", async (t: TestContext) => {
    const pollId = randomId();

    const now = toSolanaTimestamp(Date.now());
    const { pollPda } = await createPoll(
      program,
      signer,
      pollId,
      now,
      now + 3600
    );

    const candidateName = "Alice";
    const { candidatePda, candidate } = await createCandidate(
      program,
      signer,
      pollId,
      pollPda,
      candidateName
    );

    t.assert.strictEqual(candidate.vote.toNumber(), 0);

    await program.methods
      .vote(pollId, candidateName)
      .accountsStrict({
        poll: pollPda,
        candidate: candidatePda,
        signer,
      })
      .rpc();

    const candidateUpdated = await program.account.candidate.fetch(
      candidatePda
    );

    t.assert.strictEqual(candidateUpdated.name, candidateName);
    t.assert.strictEqual(candidateUpdated.vote.toNumber(), 1);
  });

  it("refuse vote if not started", async (t: TestContext) => {
    const pollId = randomId();

    const now = toSolanaTimestamp(Date.now());
    const { pollPda } = await createPoll(
      program,
      signer,
      pollId,
      now + 3600,
      now + 2 * 3600
    );

    const candidateName = "Alice";
    const { candidatePda } = await createCandidate(
      program,
      signer,
      pollId,
      pollPda,
      candidateName
    );

    await t.assert.rejects(
      program.methods
        .vote(pollId, candidateName)
        .accountsStrict({
          poll: pollPda,
          candidate: candidatePda,
          signer,
        })
        .rpc(),
      /PollNotStarted/
    );
  });

  it("refuse vote if expired", async (t: TestContext) => {
    const pollId = randomId();

    const now = toSolanaTimestamp(Date.now());
    const { pollPda } = await createPoll(
      program,
      signer,
      pollId,
      now - 3600,
      now - 500
    );

    const candidateName = "Alice";
    const { candidatePda } = await createCandidate(
      program,
      signer,
      pollId,
      pollPda,
      candidateName
    );

    await t.assert.rejects(
      program.methods
        .vote(pollId, candidateName)
        .accountsStrict({
          poll: pollPda,
          candidate: candidatePda,
          signer,
        })
        .rpc(),
      /PollExpired/
    );
  });

  it("emits a VoteEvent", async (t: TestContext) => {
    const pollId = randomId();

    const now = toSolanaTimestamp(Date.now());
    const { pollPda } = await createPoll(
      program,
      signer,
      pollId,
      now,
      now + 3600
    );

    const candidateName = "Alice";
    const { candidatePda } = await createCandidate(
      program,
      signer,
      pollId,
      pollPda,
      candidateName
    );

    const sim = await program.methods
      .vote(pollId, candidateName)
      .accountsStrict({
        poll: pollPda,
        candidate: candidatePda,
        signer,
      })
      .simulate();

    t.assert.ok(sim.events.length > 0, "No events found");
    
    const event = sim.events.find((e) => e.name === "voteEvent");

    t.assert.ok(event, "VoteEvent not found");

    t.assert.strictEqual(event.data.pollId.toNumber(), pollId.toNumber());
    t.assert.strictEqual(event.data.candidateName, candidateName);
    t.assert.strictEqual(event.data.newVoteCount.toNumber(), 1);
  });
});
