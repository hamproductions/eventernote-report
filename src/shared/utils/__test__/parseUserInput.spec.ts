import { expect, it } from 'vitest';
import { isUserId, parseUserInput } from '../parseUserInput';

it.each([
  ['demo_User-1', 'demo_User-1'],
  ['  @demo_User ', 'demo_User'],
  ['ｄｅｍｏ＿Ｕｓｅｒ', 'demo_User'],
  ['＠demo_User', 'demo_User'],
  ['https://www.eventernote.com/users/demo_User', 'demo_User'],
  ['https://www.eventernote.com/users/demo_User/events?year=2026', 'demo_User'],
  ['eventernote.com/users/demo_User#top', 'demo_User'],
  ['https://eventernote-report.ham-san.net/?user=demo_User&lang=ja', 'demo_User'],
  ['https://eventernote-report.ham-san.net/eventernote-matome?lang=ja&user=demo_User', 'demo_User']
])('reads the ID from %s', (input, id) => {
  expect(parseUserInput(input)).toBe(id);
  expect(isUserId(id)).toBe(true);
});

it.each(['デモさん', 'demo user', 'demo.user', ''])('knows that "%s" is not an ID', input => {
  expect(isUserId(parseUserInput(input))).toBe(false);
});
