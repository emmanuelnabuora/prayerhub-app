import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from './client';

export function useDiscoverGroups(type?: string) {
  return useQuery({
    queryKey: ['groups', 'discover', type],
    queryFn: async () => (await api.get('/groups', { params: type ? { type } : {} })).data,
  });
}

export function useMyGroups() {
  return useQuery({
    queryKey: ['groups', 'mine'],
    queryFn: async () => (await api.get('/groups/mine')).data,
  });
}

export function useGroupActivity() {
  return useQuery({ queryKey: ['groups', 'activity'], queryFn: async () => (await api.get('/groups/activity')).data });
}

export function useGroup(groupId: string | undefined) {
  return useQuery({
    queryKey: ['groups', groupId],
    queryFn: async () => (await api.get(`/groups/${groupId}`)).data,
    enabled: !!groupId,
  });
}

export function useGroupMembers(groupId: string | undefined) {
  return useQuery({
    queryKey: ['groups', groupId, 'members'],
    queryFn: async () => (await api.get(`/groups/${groupId}/members`)).data,
    enabled: !!groupId,
  });
}

export function useCreateGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (group: { name: string; description?: string; visibility: string; groupType?: string }) =>
      (await api.post('/groups', group)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups', 'discover'] });
      queryClient.invalidateQueries({ queryKey: ['groups', 'mine'] });
      queryClient.invalidateQueries({ queryKey: ['users', 'me'] });
    },
  });
}

export function useJoinGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (groupId: string) => (await api.post(`/groups/${groupId}/join`)).data,
    onSuccess: (_data, groupId) => {
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      queryClient.invalidateQueries({ queryKey: ['challenges'] });
      queryClient.invalidateQueries({ queryKey: ['users', 'me'] });
    },
  });
}

export function useSetGroupSchedule(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (schedule: { days: string[]; time: string; timezone: string; durationMinutes?: number }) =>
      (await api.patch(`/groups/${groupId}/schedule`, { schedule })).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['groups', groupId] }),
  });
}

export function useGroupDiscussions(groupId: string | undefined) {
  return useQuery({
    queryKey: ['groups', groupId, 'discussions'],
    queryFn: async () => (await api.get(`/groups/${groupId}/discussions`)).data,
    enabled: !!groupId,
  });
}

export function usePostDiscussion(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (post: { body: string; scriptureReference?: string }) =>
      (await api.post(`/groups/${groupId}/discussions`, post)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups', groupId, 'discussions'] });
      queryClient.invalidateQueries({ queryKey: ['groups', 'activity'] });
    },
  });
}

// Everything a leader or member can change about a group. Each one refreshes
// every group list, since names, counts and membership appear in several places.
function useGroupAction<T>(action: (vars: T) => Promise<any>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: action,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      queryClient.invalidateQueries({ queryKey: ['challenges'] });
      queryClient.invalidateQueries({ queryKey: ['users', 'me'] });
    },
  });
}

export function useUpdateGroup(groupId: string) {
  return useGroupAction(async (updates: { name: string; description: string; visibility: string }) =>
    (await api.patch(`/groups/${groupId}`, updates)).data);
}

// Leaving or deleting closes the group's own screens, so its details are
// dropped rather than asked for again.
function useGroupExit(action: () => Promise<any>, groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: action,
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['groups', groupId] });
      queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'auth' && q.queryKey[1] !== groupId });
    },
  });
}

export function useDeleteGroup(groupId: string) {
  return useGroupExit(async () => (await api.delete(`/groups/${groupId}`)).data, groupId);
}

export function useLeaveGroup(groupId: string) {
  return useGroupExit(async () => (await api.delete(`/groups/${groupId}/members/me`)).data, groupId);
}

export function useChangeMemberRole(groupId: string) {
  return useGroupAction(async (vars: { userId: string; role: 'member' | 'moderator' | 'leader' }) =>
    (await api.patch(`/groups/${groupId}/members/${vars.userId}`, { role: vars.role })).data);
}

export function useRemoveMember(groupId: string) {
  return useGroupAction(async (userId: string) => (await api.delete(`/groups/${groupId}/members/${userId}`)).data);
}

export function useJoinRequests(groupId: string) {
  return useQuery({
    queryKey: ['groups', groupId, 'requests'],
    queryFn: async () => (await api.get(`/groups/${groupId}/requests`)).data,
  });
}

export function useAnswerJoinRequest() {
  return useGroupAction(async (vars: { requestId: string; approve: boolean }) =>
    (await api.post(`/groups/invites/${vars.requestId}/approve`, { approve: vars.approve })).data);
}

export function useResetInviteLink(groupId: string) {
  return useMutation({ mutationFn: async () => (await api.post(`/groups/${groupId}/invite-link/reset`)).data });
}

export function useInvitePreview(code: string | null) {
  return useQuery({
    queryKey: ['groups', 'invite', code],
    queryFn: async () => (await api.get(`/groups/invite/${code}`)).data,
    enabled: !!code,
    retry: false,
  });
}

export function useJoinByInvite() {
  return useGroupAction(async (code: string) =>
    (await api.post(`/groups/invite/${code}/join`)).data as { status: 'joined' | 'pending_approval'; groupId: string });
}
