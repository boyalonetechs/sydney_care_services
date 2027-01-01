-- Admins can deactivate pending invitations as well as accepted team members.
-- A deactivated invitation can no longer be accepted and is distinct from a
-- pending invitation that is still waiting for the team member to join.
ALTER TABLE carers
    DROP CONSTRAINT carers_invitation_status_check;

ALTER TABLE carers
    ADD CONSTRAINT carers_invitation_status_check
        CHECK (invitation_status IN ('pending', 'accepted', 'deactivated'));
