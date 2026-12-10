import test from 'node:test';
import assert from 'node:assert/strict';
import { bots } from '../site/community.js';
import { bannerStyle, portrait } from '../site/portrait.js';
import {
  advanceCommunity, alerts, feed, getAccount, indexActivity, newState, openCommunityVisit, publish, recordAction,
  releasePost, reservePost, toggleAction, trending,
} from '../site/simulation.js';

const now = Date.UTC(2026, 11, 10, 12);

test('the starter feed is driven by identifiable, unique accounts', () => {
  const state = newState(now);
  const post = feed(state)[0].post;
  const views = indexActivity(state).get(post.id).view;
  assert.equal(post.author, 'nova');
  assert.ok(views.length > 0 && views.length <= bots.length - 1);
  assert.equal(views.length, new Set(views.map(view => view.actor)).size);
  assert.ok(views.every(view => getAccount(view.actor)?.bot && view.actor !== post.author && view.time >= post.time));
  assert.equal(recordAction(state, 'view', views[0].actor, post.id, now), false);
  assert.equal(recordAction(state, 'view', post.author, post.id, now), false);
  assert.equal(recordAction(state, 'view', 'unknown', post.id, now), false);
  assert.equal(recordAction(state, 'view', 'you', post.id, now), true);
  assert.equal(indexActivity(state).get(post.id).view.length, views.length + 1);
});

test('engagement records drive feeds, alerts, bookmarks and reply counts', () => {
  const state = newState(now);
  const post = publish(state, 'you', { text: 'night walk #AfterHours' }, now);
  assert.equal(post.topic, 'offline');
  assert.equal(publish(state, 'you', { text: 'test', parent: 'missing' }, now), null);
  assert.equal(publish(state, 'you', { text: ' '.repeat(280) }, now), null);
  assert.equal(feed(state, true).length, 1);
  assert.equal(toggleAction(state, 'follow', 'you', 'nova', now), true);
  assert.ok(feed(state, true).some(item => item.post.author === 'nova'));
  const reply = publish(state, 'nova', { text: 'bring a camera', parent: post.id }, now + 1);
  assert.equal(reply.topic, 'offline');
  assert.equal(recordAction(state, 'like', 'nova', post.id, now + 2), true);
  assert.equal(toggleAction(state, 'bookmark', 'you', post.id, now), true);
  assert.equal(toggleAction(state, 'bookmark', 'you', post.id, now), false);
  assert.deepEqual(alerts(state).map(item => item.kind), ['like', 'reply']);
  assert.equal(indexActivity(state).get(post.id).reply.length, 1);
  assert.equal(indexActivity(state).get(post.id).bookmark.length, 0);
});

test('a population of 1,000 has stable distinct accounts and attributable activity', () => {
  assert.equal(bots.length, 1000);
  assert.equal(new Set(bots.map(bot => bot.id)).size, 1000);
  assert.equal(new Set(bots.map(bot => bot.handle)).size, 1000);
  assert.ok(bots.every(bot => bot.bio && bot.topics.length));
  const illustrated = bots.filter(bot => bot.art === 'illustrated');
  assert.equal(new Set(illustrated.map(bot => portrait(bot.avatar))).size, illustrated.length);
  assert.equal(new Set(illustrated.map(bot => bannerStyle(bot.avatar))).size, illustrated.length);
});

test('a bot must finish its visit before it can open another post', () => {
  const state = newState(now);
  const sessions = new Map();
  const random = () => 0;
  const initial = state.actions.length;
  const visit = openCommunityVisit(state, sessions, { time: now, random });
  assert.ok(visit && getAccount(visit.actor).bot);
  assert.equal(openCommunityVisit(state, sessions, { time: now, random }), null);
  assert.equal(reservePost(sessions, visit.actor, 'p2'), null);
  assert.equal(advanceCommunity(state, sessions, { time: visit.seenAt - 1, random }), false);
  assert.equal(state.actions.length, initial);
  assert.equal(advanceCommunity(state, sessions, { time: visit.seenAt, random }), true);
  assert.deepEqual(state.actions.slice(initial).map(({ kind, target }) => [kind, target]), [['view', visit.post]]);
  assert.equal(advanceCommunity(state, sessions, { time: visit.reactAt, random }), true);
  const events = state.actions.slice(initial);
  assert.ok(events.some(({ kind, target, actor, time }) =>
    kind === 'repost' && target === visit.post && actor === visit.actor && time > visit.seenAt));
  assert.equal(sessions.get(visit.actor), visit);

  advanceCommunity(state, sessions, { time: visit.leaveAt, random });
  assert.equal(sessions.has(visit.actor), false);
  const next = openCommunityVisit(state, sessions, { time: visit.leaveAt, random });
  assert.equal(next.actor, visit.actor);
  assert.notEqual(next.post, visit.post);
  releasePost(sessions, visit);
  assert.equal(sessions.get(next.actor), next);
});

test('a model reservation prevents a simultaneous browsing visit', () => {
  const state = newState(now);
  const sessions = new Map();
  const model = reservePost(sessions, bots[0].id, 'p1');
  assert.ok(model);
  assert.equal(openCommunityVisit(state, sessions, { time: now, random: () => 0 }), null);
  assert.equal(advanceCommunity(state, sessions, { time: now + 10000 }), false);
  assert.equal(sessions.get(model.actor), model);
  releasePost(sessions, model);
  assert.ok(openCommunityVisit(state, sessions, { time: now, random: () => 0 }));
});

test('trending excludes stale activity', () => {
  const state = newState(now);
  const result = trending(state, now);
  assert.ok(result.topics.length && result.posts.length);
  const totals = result.topics.reduce((sum, topic) => sum + topic.count, 0);
  assert.equal(totals, state.posts.filter(post => !post.parent && post.topic).length);
  assert.deepEqual(trending(state, now + 2 * 24 * 60 * 60 * 1000), { topics: [], posts: [] });
});
