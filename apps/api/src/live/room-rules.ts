// How long a live room waits for its host to come back, and the longest any room can run.
export const HOST_GRACE = "interval '5 minutes'";
export const LONGEST_ROOM = "interval '12 hours'";

// SQL condition (for live_rooms aliased "lr") that is true for rooms people
// should still see. It hides an abandoned room even before it has been closed.
export const ROOM_IS_CURRENT = `(
  (lr.status = 'live' and lr.started_at > now() - ${LONGEST_ROOM}
     and (lr.host_left_at is null or lr.host_left_at > now() - ${HOST_GRACE}))
  or (lr.status = 'scheduled' and lr.scheduled_for > now() - ${LONGEST_ROOM})
)`;
