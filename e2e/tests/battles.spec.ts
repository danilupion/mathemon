import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import {
  addFirstChild,
  catchFirst,
  expectAccessible,
  give,
  letTimeGoBy,
  lookUp,
  playRound,
  practised,
  signUp,
  startSkill,
  test,
  wrongInstead,
} from './helpers.ts';

const ATTACK = /Quita un corazón/;
const STRONG = /Más difícil/;
const DEFEND = '¡Defenderme!';
const answering = (page: Page) => page.getByRole('button', { name: /^(¡Atacar!|¡Esquivar!)$/ });
const over = (page: Page) =>
  page.getByRole('heading', { name: /^(¡Has vencido a .+!|.+ ha ganado esta vez)$/ });

/** From the child's page, starts a battle with sums. */
const startBattle = async (page: Page): Promise<void> => {
  await page.getByRole('link', { name: /^Combates/ }).click();
  await page.getByRole('button', { name: 'Sumas', exact: true }).click();
  await expect(page.getByText(/^¡Ha aparecido .+! ¿Qué hace Bulbasaur\?$/)).toBeVisible();
};

/** Chooses a move and answers what it asks. */
const take = async (
  page: Page,
  { turn, move, isRight }: { turn: number; move: RegExp | string; isRight: boolean },
): Promise<void> => {
  await page.getByRole('button', { name: move }).click();
  await expect(answering(page)).toBeVisible();
  const right = await lookUp(page, turn);
  await give(page, isRight ? right : wrongInstead(right));
  await expect(answering(page)).toHaveCount(0);
};

/** Plays from a turn to the end, attacking and defending. */
const fight = async (page: Page, from: number, isRight: boolean): Promise<void> => {
  const defend = page.getByRole('button', { name: DEFEND });
  for (let turn = from; !(await over(page).isVisible()); turn += 1) {
    await expect(defend.or(page.getByRole('button', { name: ATTACK }))).toBeVisible();
    await take(page, { turn, move: (await defend.isVisible()) ? DEFEND : ATTACK, isRight });
  }
};

test('three good rounds make a Poké Ball, which catches the one that is beaten', async ({
  page,
}) => {
  test.slow();
  await signUp(page);
  await addFirstChild(page, 'Peque', '2.º de Primaria');
  await practised(page, { rounds: 2, right: 5 });
  await page.reload();
  await expect(page.getByRole('link', { name: /^Combates/ })).toContainText('Te falta el botón');
  await startSkill(page, 'Sumas');
  await playRound(page, 3);
  await expect(page.getByText('ya tienes una Poké Ball!')).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Ir a combatir' }).click();
  await expect(page.getByText('Tienes 1 Poké Ball.')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Bulbasaur' })).toBeChecked();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Sumas', exact: true }).click();
  await expect(page.getByText(/^¡Ha aparecido/)).toBeVisible();
  await expect(page.getByText('5 de 5 corazones')).toBeAttached();
  await expectAccessible(page);

  await page.getByRole('button', { name: STRONG }).click();
  await expect(page.getByRole('timer')).toBeVisible();
  await expectAccessible(page);
  await give(page, await lookUp(page, 1));
  await expect(page.getByText(/pierde dos corazones\.$/)).toBeVisible();
  await expect(page.getByText('3 de 5 corazones')).toBeAttached();
  await expectAccessible(page);

  await take(page, { turn: 2, move: DEFEND, isRight: true });
  await expect(page.getByText('¡Bulbasaur lo ha esquivado!')).toBeVisible();
  await expect(page.getByRole('button', { name: STRONG })).toHaveCount(0);
  await fight(page, 3, true);
  await expect(page.getByRole('heading', { name: /^¡Has vencido a/ })).toBeFocused();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Lanzar Poké Ball' }).click();
  await expect(page.getByRole('heading', { name: /^¡Has atrapado a/ })).toBeFocused();
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Elegir otra cosa' }).click();
  await page.getByRole('link', { name: 'Historial' }).click();
  const fought = page.getByRole('link', { name: /Combate: Sumas.*Ganado/ });
  await expect(fought).toBeVisible();
  await expectAccessible(page);
  await fought.click();
  await expect(page.getByRole('heading', { name: /^¡Has atrapado a/ })).toBeVisible();
});

test('without a Poké Ball, the one that is beaten says goodbye', async ({ page }) => {
  await signUp(page);
  await addFirstChild(page, 'Peque', '2.º de Primaria');
  await catchFirst(page, 6);
  await page.getByRole('link', { name: /^Combates/ }).click();
  await page.getByText('Charizard', { exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Charizard' })).toBeChecked();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Sumas', exact: true }).click();
  await expect(page.getByText(/^¡Ha aparecido .+! ¿Qué hace Charizard\?$/)).toBeVisible();
  await fight(page, 1, true);
  await expect(page.getByText(/se despide y vuelve a la hierba\.$/)).toBeVisible();
  await expect(page.getByText('Haz tres rondas con 5 aciertos o más y tendrás una.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Lanzar Poké Ball' })).toHaveCount(0);
  await expectAccessible(page);
});

test('a battle can be left half way, and a lost one shows how it was done', async ({ page }) => {
  await signUp(page);
  await addFirstChild(page, 'Peque', '2.º de Primaria');
  await startBattle(page);
  await take(page, { turn: 1, move: ATTACK, isRight: false });
  await expect(page.getByText(/ha fallado\.$/)).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Dejarlo para luego' }).click();
  await page.getByRole('link', { name: /^Combates.*a medias/ }).click();
  await expectAccessible(page);
  await page.getByRole('link', { name: 'Seguir el combate' }).click();
  // The reply to an answer gets lost: sending it again shows where the battle is.
  await page.route(
    '**/answers',
    async (route) => {
      await route.fetch();
      await route.abort();
    },
    { times: 1 },
  );
  await page.getByRole('button', { name: DEFEND }).click();
  await expect(answering(page)).toBeInViewport({ ratio: 1 });
  await give(page, wrongInstead(await lookUp(page, 2)));
  await expect(page.getByText('No hay conexión. Prueba otra vez en un momento.')).toBeVisible();
  await answering(page).click();
  await expect(page.getByText('2 de 3 corazones')).toBeAttached();
  await fight(page, 3, false);
  await expect(page.getByRole('heading', { name: /ha ganado esta vez$/ })).toBeFocused();
  const failed = page.getByRole('region', { name: 'Lo que ha fallado, y cómo se hace' });
  await expect(failed.getByText('Unidades:').first()).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('link', { name: 'Otro combate' }).click();
  await expect(page.getByText('¿Con qué luchas?')).toBeVisible();
});

test('when the time runs out the turn is lost, unless the family stops the clock', async ({
  page,
}) => {
  test.slow();
  await signUp(page);
  await addFirstChild(page, 'Peque', '2.º de Primaria');
  const home = page.url();
  await startBattle(page);
  await page.getByRole('button', { name: ATTACK }).click();
  await expect(page.getByRole('timer')).toBeVisible();
  await letTimeGoBy(page, 300);
  await page.reload();
  await expect(page.getByText('¡Se acabó el tiempo!')).toBeVisible();
  await expect(page.getByText(/^¡Se acabó el tiempo! .+ ha fallado\.$/)).toBeVisible();
  await expect(page.getByRole('button', { name: DEFEND })).toBeVisible();
  await expectAccessible(page);
  await take(page, { turn: 2, move: DEFEND, isRight: true });
  await page.getByRole('button', { name: 'Huir' }).click();
  await expect(page.getByRole('heading', { name: /^Has huido de/ })).toBeVisible();
  await expect(page.getByText('Fuera de tiempo')).toBeVisible();

  await page.goto(home.replace('/jugar/', '/familia/'));
  await page.getByLabel('Reloj en los combates').selectOption('Sin reloj');
  await expect(page.getByText('Guardado')).toBeVisible();
  await page.goto(home);
  await startBattle(page);
  await page.getByRole('button', { name: ATTACK }).click();
  await expect(answering(page)).toBeVisible();
  await expect(page.getByRole('timer')).toHaveCount(0);
});
