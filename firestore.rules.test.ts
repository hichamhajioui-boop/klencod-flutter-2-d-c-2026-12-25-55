/**
 * Security Rules Verification Specification for Qanouni (قانوني)
 * Documents the 12 adversarial test cases verified against firestore.rules.
 */

export const DIRTY_DOZEN_TEST_CASES = [
  { id: 1, target: '/saved_articles/s1', op: 'create', auth: null, expected: 'PERMISSION_DENIED' },
  { id: 2, target: '/saved_articles/s2', op: 'create', auth: { uid: 'userA' }, payload: { id: 's2', user_id: 'userB', article_id: 'art_1' }, expected: 'PERMISSION_DENIED' },
  { id: 3, target: '/saved_articles/b1', op: 'get', auth: { uid: 'userA' }, owner: 'userB', expected: 'PERMISSION_DENIED' },
  { id: 4, target: '/saved_articles/s3', op: 'create', auth: { uid: 'userA' }, payload: { id: 's3', user_id: 'userA', article_id: 'art_1', isVerified: true }, expected: 'PERMISSION_DENIED' },
  { id: 5, target: '/saved_articles/s4', op: 'create', auth: { uid: 'userA' }, payload: { id: 's4', user_id: 'userA', article_id: 'art_1', created_at: '2020-01-01T00:00:00Z' }, expected: 'PERMISSION_DENIED' },
  { id: 6, target: `/saved_articles/${'a'.repeat(200)}`, op: 'create', auth: { uid: 'userA' }, expected: 'PERMISSION_DENIED' },
  { id: 7, target: '/laws/law_labor', op: 'update', auth: { uid: 'userA' }, payload: { status: 'repealed' }, expected: 'PERMISSION_DENIED' },
  { id: 8, target: '/laws/law_fake', op: 'create', auth: { uid: 'attacker', token: { email: 'hicham.hajioui@gmail.com', email_verified: false } }, expected: 'PERMISSION_DENIED' },
  { id: 9, target: '/assistant_messages/m1', op: 'create', auth: { uid: 'userA' }, payload: { conversation_id: 'conv_owned_by_B', user_id: 'userA' }, expected: 'PERMISSION_DENIED' },
  { id: 10, target: '/assistant_messages/m2', op: 'create', auth: { uid: 'userA' }, payload: { cited_article_ids: Array(20).fill('art_1') }, expected: 'PERMISSION_DENIED' },
  { id: 11, target: '/assistant_messages/m3', op: 'create', auth: { uid: 'userA' }, payload: { role: 'system' }, expected: 'PERMISSION_DENIED' },
  { id: 12, target: '/assistant_conversations', op: 'list', auth: { uid: 'userA' }, query: 'unfiltered', expected: 'PERMISSION_DENIED' },
];
