// pixels per second for each energy level
const ENERGY_SPEEDS = { low: 150, medium: 260, high: 480 }

const MIN_TELEPORT_GAP = 0.5


class CommitSquare {
  constructor(i) {
    this.date = table.getString(i, 'date')
    this.message = table.getString(i, 'message')
    this.energy = table.getString(i, 'energy')
    this.gaveUp = table.getString(i, 'gave_up') == 'yes'
    this.speed = ENERGY_SPEEDS[this.energy]

    // two seconds on screen per hour worked
    this.lifetime = max(1, table.getNum(i, 'hours_worked') * 2)
    this.age = 0

    // giving up ends the round before the time runs out
    this.endTime = this.gaveUp ? this.lifetime * 0.6 : this.lifetime

    // one attempt means it worked first try so it never teleports
    this.teleportGap = max(MIN_TELEPORT_GAP, this.lifetime / table.getNum(i, 'attempts'))
    this.nextTeleport = this.teleportGap

    this.body = this.newBody()
    this.captured = false

    // one decoy per search
    this.decoys = []
    for (let d = 0; d < table.getNum(i, 'searches'); d++) {
      this.decoys.push(this.newBody())
    }
  }
// Cords for the squares
  newBody() {
    return {
      x: random(0, width - boxSize),
      y: random(playTop, height - boxSize),
      angle: random(TWO_PI),
      nextTurn: 0
    }
  }
// Moves square each frame based on its energy level and angle
  update(frame) {
    this.age += frame

    if (this.age >= this.nextTeleport) {
      this.body.x = random(0, width - boxSize)
      this.body.y = random(playTop, height - boxSize)
      this.nextTeleport += this.teleportGap
    }

    this.move(this.body, frame)
    for (let decoy of this.decoys) {
      this.move(decoy, frame)
    }
  }
// Movement logic
  move(body, frame) {
    if (this.energy == 'low') {
      // slow drifting curve
      body.angle += random(-3, 3) * frame
    } else if (this.energy == 'high') {
      // sudden sharp turns
      body.nextTurn -= frame
      if (body.nextTurn <= 0) {
        body.angle = random(TWO_PI)
        body.nextTurn = 0.35
      }
    }

    body.x += cos(body.angle) * this.speed * frame
    body.y += sin(body.angle) * this.speed * frame

    // bounce off the edges of the play area
    if (body.x < 0 || body.x > width - boxSize) {
      body.angle = PI - body.angle
      body.x = constrain(body.x, 0, width - boxSize)
    }
    if (body.y < playTop || body.y > height - boxSize) {
      body.angle = -body.angle
      body.y = constrain(body.y, playTop, height - boxSize)
    }
  }

  // how much of the full time is left
  timeLeft() {
    return max(0, 1 - this.age / this.lifetime)
  }

  isDone() {
    return this.captured || this.age >= this.endTime
  }

  display() {
    // a commit that was given up on fades away over its second half
    let fade = 1
    if (this.gaveUp) {
      fade = map(this.age, this.endTime / 2, this.endTime, 1, 0, true)
    }

    noStroke()
    fill(64, 196, 99, 70 * fade)
    for (let decoy of this.decoys) {
      rect(decoy.x, decoy.y, boxSize, boxSize, 4)
    }

    fill(64, 196, 99, 255 * fade)
    rect(this.body.x, this.body.y, boxSize, boxSize, 4)
  }

  capture(px, py) {
    if (this.gaveUp) {
      return false
    }
    if (this.isInside(this.body, px, py)) {
      this.captured = true
      return true
    }
    return false
  }

  hitDecoy(px, py) {
    for (let decoy of this.decoys) {
      if (this.isInside(decoy, px, py)) {
        return true
      }
    }
    return false
  }
  isInside(body, px, py) {
    return px > body.x && px < body.x + boxSize && py > body.y && py < body.y + boxSize
  }
}
