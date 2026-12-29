import type { PokemonType } from './species-rows.js';
import type { Species } from './species.js';

/** An attack and a strong one of each type, by their names in Spain. */
const ATTACKS: Readonly<Record<PokemonType, readonly [string, string]>> = {
  normal: ['Placaje', 'Golpe Cuerpo'],
  fire: ['Ascuas', 'Lanzallamas'],
  water: ['Pistola Agua', 'Hidrobomba'],
  grass: ['Látigo Cepa', 'Rayo Solar'],
  electric: ['Impactrueno', 'Trueno'],
  ice: ['Nieve Polvo', 'Rayo Hielo'],
  fighting: ['Golpe Kárate', 'Tajo Cruzado'],
  poison: ['Picotazo Veneno', 'Bomba Lodo'],
  ground: ['Disparo Lodo', 'Terremoto'],
  flying: ['Ataque Ala', 'Pájaro Osado'],
  psychic: ['Confusión', 'Psíquico'],
  bug: ['Picadura', 'Zumbido'],
  rock: ['Lanzarrocas', 'Avalancha'],
  ghost: ['Lengüetazo', 'Bola Sombra'],
  dragon: ['Dragoaliento', 'Cometa Draco'],
  dark: ['Mordisco', 'Pulso Umbrío'],
  steel: ['Garra Metal', 'Foco Resplandor'],
  fairy: ['Viento Feérico', 'Fuerza Lunar'],
};

/** What a Pokémon attacks with, by its main type. */
export const attacksOf = ({ types: [main] }: Species): { attack: string; strong: string } => {
  const [attack, strong] = ATTACKS[main];
  return { attack, strong };
};
