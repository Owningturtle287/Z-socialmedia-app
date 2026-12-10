import test from 'node:test';
import assert from 'node:assert/strict';
import { applyTurn, planTurn } from '../site/agent.js';
import { alerts, getAccount, indexActivity, newState, publish } from '../site/simulation.js';
import { ingestWorld, rankedNews } from '../site/world.js';

const now = Date.UTC(2026, 11, 10, 12);
const headline = {
  id: 'story-nasa-example', publisher: 'NASA', title: 'NASA publishes new telescope observations',
  url: 'https://www.nasa.gov/', topic: 'science', publishedAt: now - 1000,
};

test('a contextual turn includes the thread, the human follow-up and related source material', () => {
  const state = newState(now);
  const root = publish(state, 'nova', { text: 'Looking for pictures from the new telescope', topic: 'science' }, now);
  const target = publish(state, 'you', { text: 'Does NASA have more telescope observations?', parent: root.id }, now + 100);
  state.modelSpeakers = ['nova'];
  const plan = planTurn(state, [headline], { target, random: () => 0 });
  assert.equal(plan.bot.id, 'nova');
  const context = JSON.parse(plan.prompt[1].content);
  assert.equal(context.currentHumanMessage.id, target.id);
  assert.ok(context.conversation.some(item => item.id === root.id));
  assert.equal(context.verifiedHeadlines[0].id, headline.id);

  const generated = 'NASA’s headline mentions new telescope observations. The release is where I’d look for the images.';
  const result = applyTurn(state, plan, { text: generated, story: headline.id }, now + 200);
  assert.equal(result.post.text, generated);
  assert.equal(result.post.parent, target.id);
  assert.equal(result.post.source.id, headline.id);
  assert.equal(result.post.author, 'nova');
  assert.equal(alerts(state)[0].target, target.id);
  const engagement = indexActivity(state).get(target.id);
  assert.ok(engagement.view.some(event => event.actor === 'nova'));
  assert.equal(engagement.reply.length, 1);
});

test('decisions cannot fabricate targets or repeat a contribution', () => {
  const state = newState(now);
  const human = publish(state, 'you', { text: 'What are you listening to tonight?' }, now);
  const plan = planTurn(state, [], { target: human, random: () => 0.33, busy: new Set(['nova']) });
  assert.notEqual(plan.bot.id, 'nova');
  const initial = state.posts.length;
  const initialViews = state.actions.length;
  assert.equal(applyTurn(state, plan, { action: 'reply', target: 'nonexistent-post', text: 'Something from my saved playlist.' }), null);
  assert.equal(applyTurn(state, plan, { action: 'reply', target: human.id, text: human.text }), null);
  assert.equal(state.posts.length, initial);
  assert.deepEqual(state.actions.slice(initialViews).map(action => [action.kind, action.actor, action.target]),
    [['view', plan.bot.id, human.id]]);
});

test('world news and generated posts merge once and preserve local posts', () => {
  const state = newState(now);
  const local = publish(state, 'you', { text: 'My local post' }, now);
  const payload = {
    stories: [headline, { ...headline, id: 'untrusted', url: 'javascript:alert(1)' }],
    posts: [{ id: 'z-nasa-reaction', author: 'u0003', text: 'Hoping this release includes the raw telescope frames.', source: headline, time: now }],
    updated: now,
  };
  const initial = ingestWorld(state, payload, now);
  assert.equal(initial.stories.length, 1);
  assert.equal(initial.newPosts.length, 1);
  assert.equal(initial.newPosts[0].generated, true);
  assert.ok(getAccount(initial.newPosts[0].author).bot);
  assert.equal(ingestWorld(state, payload, now).newPosts.length, 0);
  assert.equal(state.posts.find(post => post.id === local.id).text, 'My local post');
  assert.equal(rankedNews(initial.stories, state, indexActivity(state), now)[0].id, headline.id);
});
