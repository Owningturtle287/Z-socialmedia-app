import test from 'node:test';
import assert from 'node:assert/strict';
import { bots } from '../site/community.js';
import { bannerStyle, portrait } from '../site/portrait.js';
import {
  alerts, communityWave, feed, getAccount, indexActivity, newState, publish, recordAction, toggleAction, trending,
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

  const state = newState(now);
  const initial = state.actions.length;
  communityWave(state, 24, { time: now, random: () => 0.45 });
  assert.ok(state.actions.length > initial);
  assert.ok(state.actions.slice(initial).every(action => getAccount(action.actor)?.bot));
  const views = state.actions.filter(action => action.kind === 'view');
  assert.equal(views.length, new Set(views.map(({ actor, target }) => actor + '/' + target)).size);
});

test('trending excludes stale activity', () => {
  const state = newState(now);
  const result = trending(state, now);
  assert.ok(result.topics.length && result.posts.length);
  const totals = result.topics.reduce((sum, topic) => sum + topic.count, 0);
  assert.equal(totals, state.posts.filter(post => !post.parent && post.topic).length);
  assert.deepEqual(trending(state, now + 2 * 24 * 60 * 60 * 1000), { topics: [], posts: [] });
});
