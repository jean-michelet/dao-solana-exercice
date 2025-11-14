use anchor_lang::prelude::*;

declare_id!("CvwiCAWpRDyfzs3UmczVwunQNJPSwbiWzgxw5XhoxgZe");

#[program]
pub mod voting {
    use super::*;

    pub fn initialize_poll(
        ctx: Context<InitializePoll>,
        poll_id: u64,
        description: String,
        start: u64,
        end: u64,
    ) -> Result<()> {
        ctx.accounts.poll.set_inner(Poll {
            id: poll_id,
            description,
            start,
            end,
            index: 0,
            candidate_amount: 0,
        });

        Ok(())
    }

    pub fn initialize_candidate(
        ctx: Context<InitializeCandidate>,
        poll_id: u64,
        name: String,
    ) -> Result<()> {
        let poll = &mut ctx.accounts.poll;

        ctx.accounts.candidate.set_inner(Candidate {
            poll_id,
            name,
            vote: 0,
        });

        poll.candidate_amount += 1;

        Ok(())
    }

    pub fn vote(ctx: Context<Vote>, poll_id: u64, candidate_name: String) -> Result<()> {
        let poll = &ctx.accounts.poll;

        let now = Clock::get()?.unix_timestamp as u64;
        require!(now >= poll.start, VotingError::PollNotStarted);
        require!(now <= poll.end, VotingError::PollExpired);

        let candidate = &mut ctx.accounts.candidate;
        candidate.vote += 1;

        emit!(VoteEvent {
            poll_id,
            candidate_name,
            new_vote_count: candidate.vote,
        });

        Ok(())
    }
}

#[derive(Accounts)]
#[instruction(poll_id: u64)]
pub struct InitializePoll<'info> {
    #[account(mut)]
    pub signer: Signer<'info>,

    #[account(
        init,
        payer = signer,
        space = 8 + Poll::INIT_SPACE,
        seeds = [b"account", poll_id.to_be_bytes().as_ref()],
        bump,
    )]
    pub poll: Account<'info, Poll>,

    pub system_program: Program<'info, System>,
}

#[account]
#[derive(InitSpace)]
pub struct Poll {
    pub id: u64,

    #[max_len(280)]
    pub description: String,

    pub start: u64,
    pub end: u64,
    pub index: u64,
    pub candidate_amount: u64,
}

#[derive(Accounts)]
#[instruction(poll_id: u64, candidate_name: String)]
pub struct InitializeCandidate<'info> {
    #[account(mut)]
    pub signer: Signer<'info>,

    #[account(
        mut,
        seeds = [b"account", poll_id.to_be_bytes().as_ref()],
        bump,
    )]
    pub poll: Account<'info, Poll>,

    #[account(
        init,
        payer = signer,
        space = 8 + Candidate::INIT_SPACE,
        seeds = [
            b"candidate",
            poll_id.to_be_bytes().as_ref(),
            candidate_name.as_ref()
        ],
        bump,
    )]
    pub candidate: Account<'info, Candidate>,

    pub system_program: Program<'info, System>,
}

#[account]
#[derive(InitSpace)]
pub struct Candidate {
    pub poll_id: u64,
    #[max_len(250)]
    pub name: String,
    pub vote: u64,
}

#[derive(Accounts)]
#[instruction(poll_id: u64, candidate_name: String)]
pub struct Vote<'info> {
    #[account()]
    pub signer: Signer<'info>,

    #[account(
        seeds = [b"account", poll_id.to_be_bytes().as_ref()],
        bump,
    )]
    pub poll: Account<'info, Poll>,

    #[account(
        mut,
        seeds = [
            b"candidate",
            poll_id.to_be_bytes().as_ref(),
            candidate_name.as_ref()
        ],
        bump,
    )]
    pub candidate: Account<'info, Candidate>,
}

#[event]
pub struct VoteEvent {
    pub poll_id: u64,
    pub candidate_name: String,
    pub new_vote_count: u64,
}

#[error_code]
pub enum VotingError {
    #[msg("Poll has not started yet")]
    PollNotStarted,
    #[msg("Poll has already expired")]
    PollExpired,
}
