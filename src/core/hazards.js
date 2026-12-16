/**
 * Hazards are the dangerous things attached to a location. Monsters are
 * hazards too: they have health, can be struck with the `attack` command and
 * apply their effect when the player first walks into them.
 */

const DEFINITIONS = {
  mire: {
    type: 'mire',
    kind: 'terrain',
    name: 'Drowning Mire',
    description: 'A patch of hungry bog. Reeds hide water deep enough to swallow a boot.',
    icon: 'assets/sprites/mire.svg',
    damage: 1,
    effect: ({ player, hazard }) => {
      const damage = player.takeDamage(hazard.damage)

      return {
        damage,
        message: damage > 0
          ? `The Drowning Mire sucks at your boots. You lose ${damage} health.`
          : ''
      }
    }
  },
  wraith: {
    type: 'wraith',
    kind: 'monster',
    name: 'Gloom Wraith',
    description: 'A tall shape of tattered shadow. Cold pours from it like smoke.',
    icon: 'assets/sprites/gloom-wraith.svg',
    damage: 1,
    maxHp: 2,
    effect: ({ player, hazard }) => {
      if (hazard.isDefeated) {
        return { damage: 0, message: '' }
      }

      const damage = player.takeDamage(hazard.damage)

      return {
        damage,
        message: damage > 0
          ? `The Gloom Wraith rakes you with claws of frost. You lose ${damage} health.`
          : 'The Gloom Wraith hisses, but its claws find only air.'
      }
    }
  }
}

export const HAZARD_TYPES = Object.freeze(Object.keys(DEFINITIONS))

/**
 * A dangerous feature of a game location.
 */
export class Hazard {
  /**
   * @param {object} definition The hazard properties.
   */
  constructor ({
    id,
    type,
    name,
    description = '',
    kind = 'terrain',
    damage = 1,
    maxHp = 0,
    hp = maxHp,
    icon = '',
    effect = null
  }) {
    if (typeof id !== 'string' || id.trim() === '') {
      throw new TypeError('A hazard needs a non-empty string id.')
    }

    if (typeof type !== 'string' || type.trim() === '') {
      throw new TypeError('A hazard needs a non-empty string type.')
    }

    if (typeof name !== 'string' || name.trim() === '') {
      throw new TypeError('A hazard needs a non-empty string name.')
    }

    if (!Number.isInteger(damage) || damage < 0) {
      throw new TypeError('Hazard damage must be a non-negative integer.')
    }

    if (!Number.isInteger(maxHp) || maxHp < 0) {
      throw new TypeError('Hazard maxHp must be a non-negative integer.')
    }

    if (effect !== null && typeof effect !== 'function') {
      throw new TypeError('A hazard effect must be a function or null.')
    }

    this.id = id
    this.type = type
    this.name = name
    this.description = description
    this.kind = kind
    this.damage = damage
    this.icon = icon
    this.effect = effect

    if (kind === 'monster') {
      if (maxHp < 1) {
        throw new RangeError('A monster hazard needs at least one health point.')
      }

      if (!Number.isInteger(hp) || hp < 0 || hp > maxHp) {
        throw new RangeError('A monster hazard health must be between 0 and maxHp.')
      }

      this.maxHp = maxHp
      this.hp = hp
    } else {
      this.maxHp = 0
      this.hp = 0
    }
  }

  /**
   * @returns {boolean} Whether this hazard is a living creature.
   */
  get isMonster () {
    return this.kind === 'monster'
  }

  /**
   * @returns {boolean} Whether a monster hazard has lost all its health.
   */
  get isDefeated () {
    return this.isMonster && this.hp <= 0
  }

  /**
   * Apply the hazard to a player.
   *
   * @param {{ player: object }} context The player being affected.
   * @returns {{ damage: number, message: string }} What happened.
   */
  apply ({ player }) {
    if (this.isDefeated) {
      return { damage: 0, message: '' }
    }

    if (typeof this.effect !== 'function') {
      return { damage: 0, message: '' }
    }

    return this.effect({ player, hazard: this })
  }

  /**
   * Reduce a monster's health.
   *
   * @param {number} amount Non-negative integer damage.
   * @returns {number} Damage actually dealt.
   */
  takeDamage (amount) {
    if (!Number.isInteger(amount) || amount < 0) {
      throw new TypeError('Hazard damage taken must be a non-negative integer.')
    }

    if (!this.isMonster) {
      return 0
    }

    const dealt = Math.min(this.hp, amount)
    this.hp -= dealt
    return dealt
  }

  /**
   * @returns {{ id: string, type: string, hp: number }} The serialisable form.
   */
  toJSON () {
    return { id: this.id, type: this.type, hp: this.hp }
  }
}

/**
 * Create a fresh hazard instance from the catalogue.
 *
 * @param {string} type The hazard type, such as "mire" or "wraith".
 * @param {{ id?: string, hp?: number }} options Instance id and health override.
 * @returns {Hazard} A new hazard instance.
 */
export function createHazard (type, { id = type, hp } = {}) {
  if (!Object.hasOwn(DEFINITIONS, type)) {
    throw new RangeError(`Unknown hazard type "${String(type)}".`)
  }

  const definition = DEFINITIONS[type]
  return new Hazard({
    ...definition,
    id,
    hp: hp === undefined ? definition.maxHp ?? 0 : hp
  })
}
