import { bots, visitor, topics, starterPosts, replies, generalReplies } from './community.js';

const starterBots = bots.slice(0, 15);
const accounted = new Map([visitor, ...bots].map(account => [account.id, account]));
const recentWindow = 24 * 60 * 60 * 1000;
const topicByTag = new Map(topics.map(topic => [topic.tag.toLowerCase(), topic.id]));
export const limit = 280;

export const getAccount = id => accounted.get(id);
export const getTopic = id => topics.find(topic => topic.id === id);
export const getPost = (state, id) => state.posts.find(post => post.id === id);

export function inferTopic(text) {
  const tags = String(text).match(/#[a-z0-9_]+/gi) ?? [];
  for (const tag of tags) {
    const topic = topicByTag.get(tag.slice(1).toLowerCase());
    if (topic) return topic;
  }
  return null;
}

export function publish(state, author, { text = '', topic = null, parent = null, media = null }, time) {
  text = text.trim();
  const parentPost = getPost(state, parent);
  if (!getAccount(author) || text.length > limit || (!text && !media) || (parent && !parentPost)) return null;
  const post = {
    id: 'p' + (state.namespace ? state.namespace + '-' : '') + state.nextId++, author, text, topic: getTopic(topic)?.id ?? parentPost?.topic ?? inferTopic(text),
    parent, media, time,
  };
  state.posts.push(post);
  return post;
}

export function hasAction(state, kind, actor, target) {
  return state.actions.some(action => action.kind === kind && action.actor === actor && action.target === target);
}

export function recordAction(state, kind, actor, target, time) {
  if (!getAccount(actor) || hasAction(state, kind, actor, target)) return false;
  if (kind === 'follow') {
    if (!getAccount(target) || actor === target) return false;
  } else {
    const post = getPost(state, target);
    if (!post || !['view', 'like', 'repost', 'bookmark'].includes(kind)) return false;
    if (kind === 'view' && actor === post.author) return false;
  }
  state.actions.push({ kind, actor, target, time });
  return true;
}

export function toggleAction(state, kind, actor, target, time) {
  if (!['like', 'repost', 'bookmark', 'follow'].includes(kind)) return false;
  const index = state.actions.findIndex(action => action.kind === kind && action.actor === actor && action.target === target);
  if (index < 0) return recordAction(state, kind, actor, target, time);
  state.actions.splice(index, 1);
  return false;
}

export function indexActivity(state) {
  const posts = new Map(state.posts.map(post => [post.id, { view: [], like: [], repost: [], bookmark: [], reply: [] }]));
  for (const action of state.actions) posts.get(action.target)?.[action.kind]?.push(action);
  for (const post of state.posts) {
    if (post.parent) posts.get(post.parent)?.reply.push(post);
  }
  return posts;
}

function followTargets(state, actor) {
  return new Set(state.actions.filter(action => action.kind === 'follow' && action.actor === actor).map(action => action.target));
}

function pick(items, random) {
  return items[Math.floor(random() * items.length)];
}

function pickWeighted(items, weight, random) {
  if (!items.length) return null;
  const weights = items.map(weight);
  let position = random() * weights.reduce((sum, value) => sum + value, 0);
  return items.find((item, index) => (position -= weights[index]) < 0) ?? items.at(-1);
}

function unusedDraft(state, bot, random) {
  const sent = new Set(state.posts.filter(post => post.author === bot.id).map(post => post.text));
  return pick((drafts[bot.id] ?? []).filter(([, text]) => !sent.has(text)), random);
}

function postToRead(state, bot, time, random, featured) {
  const followed = new Set();
  const viewed = new Set();
  for (const action of state.actions) {
    if (action.actor !== bot.id) continue;
    if (action.kind === 'follow') followed.add(action.target);
    if (action.kind === 'view') viewed.add(action.target);
  }
  const available = state.posts.filter(post => post.author !== bot.id && !viewed.has(post.id) && post.time <= time);
  return pickWeighted(available, post => {
    const affinity = bot.topics.includes(post.topic) ? 4 : 1;
    const familiarity = followed.has(post.author) ? 1.35 : 1;
    const age = Math.max(0, time - post.time) / 60000;
    const freshness = 0.15 + 3 / (1 + age / 12);
    return affinity * familiarity * freshness * (post.parent ? 0.55 : 1) * (post.id === featured ? 8 : 1);
  }, random);
}

function reactToPost(state, bot, post, time, random, seeded = false) {
  const affinity = bot.topics.includes(post.topic);
  if (random() >= bot.social * (seeded ? (affinity ? 0.8 : 0.28) : (affinity ? 0.33 : 0.065))) return false;
  const kind = !post.parent && random() < 0.22 ? 'repost' : 'like';
  const reaction = recordAction(state, kind, bot.id, post.id, time);
  if (random() < 0.16) recordAction(state, 'follow', bot.id, post.author, time);
  if (seeded && random() < (affinity ? 0.27 : 0.12) && !post.parent) {
    const prior = new Set(state.posts.filter(item => item.parent === post.id || item.author === bot.id).map(item => item.text));
    const text = pick((replies[post.topic] ?? generalReplies).filter(line => !prior.has(line)), random);
    if (text) publish(state, bot.id, { text, parent: post.id }, time);
  }
  return reaction;
}

function seedVisit(state, bot, time, random, seeded = false) {
  if (random() > bot.active) return;
  const post = postToRead(state, bot, time, random);
  if (post && recordAction(state, 'view', bot.id, post.id, time)) {
    reactToPost(state, bot, post, time + 350, random, seeded);
  }
}

export function newState(now = Date.now()) {
  const state = { version: 1, nextId: 1, turn: 0, theme: 'dark', running: true, posts: [], actions: [] };
  starterPosts.forEach((post, index) => publish(state, post.author, post, now - (2 + index * 4) * 60 * 1000));

  let seed = 834011;
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let tick = 140; tick > 0; tick--) {
    const bot = starterBots[tick % starterBots.length];
    seedVisit(state, bot, now - tick * 1600, random, true);
  }
  for (let tick = 220; tick > 0; tick--) {
    const account = bots[starterBots.length + Math.floor(random() * (bots.length - starterBots.length))];
    seedVisit(state, account, now - tick * 800, random);
  }
  state.namespace = crypto.randomUUID();
  state.startedAt = now;
  return state;
}

export function feed(state, followingOnly = false) {
  const following = followTargets(state, visitor.id);
  const posts = state.posts.filter(post => !post.parent).sort((a, b) => b.time - a.time);
  const items = new Map();
  for (const post of posts) {
    if (!followingOnly || post.author === visitor.id || following.has(post.author)) {
      items.set(post.id, { post, time: post.time });
    }
  }
  for (const action of state.actions) {
    if (action.kind !== 'repost') continue;
    if (followingOnly && action.actor !== visitor.id && !following.has(action.actor)) continue;
    const post = getPost(state, action.target);
    if (!post || post.parent) continue;
    const existing = items.get(post.id);
    if (!followingOnly && action.actor !== visitor.id && action.time < (state.startedAt ?? 0)) continue;
    if (!existing || action.time > existing.time) items.set(post.id, { post, time: action.time, reposter: action.actor });
  }
  return [...items.values()].sort((left, right) => right.time - left.time);
}

export function reservePost(sessions, actor, post) {
  if (sessions.has(actor)) return null;
  const session = { actor, post };
  sessions.set(actor, session);
  return session;
}

export function releasePost(sessions, session) {
  if (sessions.get(session.actor) === session) sessions.delete(session.actor);
}

export function openCommunityVisit(state, sessions, { time = Date.now(), random = Math.random, featured = null } = {}) {
  // A short sample spreads visits among the roster without scanning the whole community every tick.
  for (let attempt = 0; attempt < 6; attempt++) {
    const bot = pick(bots, random);
    if (sessions.has(bot.id) || random() > bot.active) continue;
    const post = postToRead(state, bot, time, random, featured);
    if (!post) continue;
    const visit = reservePost(sessions, bot.id, post.id);
    visit.seenAt = time + 650 + Math.floor(random() * 950);
    visit.reactAt = visit.seenAt + 450 + Math.floor(random() * 1750);
    visit.leaveAt = visit.reactAt + 400 + Math.floor(random() * 900);
    return visit;
  }
  return null;
}

export function advanceCommunity(state, sessions, { time = Date.now(), random = Math.random } = {}) {
  let changed = false;
  for (const visit of sessions.values()) {
    if (visit.seenAt === undefined) continue;
    if (!visit.seen && time >= visit.seenAt) {
      visit.seen = recordAction(state, 'view', visit.actor, visit.post, time);
      if (!visit.seen) {
        releasePost(sessions, visit);
        continue;
      }
      visit.reactAt = Math.max(visit.reactAt, time + 350);
      changed = true;
    }
    if (visit.seen && !visit.reacted && time >= visit.reactAt) {
      visit.reacted = true;
      const reacted = reactToPost(state, getAccount(visit.actor), getPost(state, visit.post), time, random);
      changed = reacted || changed;
    }
    if (visit.reacted && time >= visit.leaveAt) releasePost(sessions, visit);
  }
  return changed;
}

function score(post, activity, now) {
  const since = Math.max(post.time - 1, now - recentWindow);
  const count = kind => activity[kind].filter(entry => entry.time >= since).length;
  return count('view') + 2 * count('like') + 4 * count('repost') + 3 * count('reply');
}

export function trending(state, now = Date.now(), activity = indexActivity(state)) {
  const totals = new Map(topics.map(topic => [topic.id, { ...topic, count: 0, score: 0 }]));
  const posts = [];
  for (const post of state.posts) {
    if (post.parent) continue;
    const engagement = score(post, activity.get(post.id), now);
    if (engagement) posts.push({ post, score: engagement });
    const total = totals.get(post.topic);
    if (!total) continue;
    if (post.time >= now - recentWindow) total.count++;
    total.score += engagement;
  }
  return {
    topics: [...totals.values()].filter(topic => topic.count || topic.score).sort((a, b) => b.score - a.score || b.count - a.count),
    posts: posts.sort((a, b) => b.score - a.score || b.post.time - a.post.time).map(item => item.post),
  };
}

export function alerts(state) {
  const actions = state.actions.filter(({ kind, actor, target }) => actor !== visitor.id &&
    (kind === 'follow' ? target === visitor.id :
      ['like', 'repost'].includes(kind) && getPost(state, target)?.author === visitor.id));
  const repliesToYou = state.posts.filter(post => post.parent && post.author !== visitor.id && getPost(state, post.parent)?.author === visitor.id)
    .map(post => ({ kind: 'reply', actor: post.author, target: post.parent, time: post.time, text: post.text }));
  return [...actions, ...repliesToYou].sort((a, b) => b.time - a.time);
}
