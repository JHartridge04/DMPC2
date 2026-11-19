let table
let canvas
let titleFont
let playerData
let captured = []

// which square's panel is open on the reveal screen, -1 for none
let selected = -1

let boxSize = 40
let gap = 70
let startX = 80
let startY = 220

// squares stay below the round info at the top of the screen
let playTop = 110

// pause between rounds
let roundPause = 0.8

// intro -> playing -> score -> reveal -> player
let state = 'intro'
let roundNum = 0
let current
let pauseLeft = 0
let score = 0

// stops clicks from the last round skipping past the score screen
let scoreBuffer = 2000
let scoreShownAt = 0


async function setup() {
  table = await loadTable('js/commits.csv', ',', 'header')

  canvas = createCanvas(windowWidth, windowHeight)
  titleFont = await loadFont('tools/Blacklisted.ttf')

}

function draw() {
  background(250)
  // data text switches to monospace, so start each frame on the title font
  textFont(titleFont)
  // screens switch to a hand when hovering something clickable
  cursor(ARROW)

  if (state == 'intro') {
    drawIntro()
  } else if (state == 'playing') {
    drawPlaying()
  } else if (state == 'score') {
    drawScore()
  } else if (state == 'reveal') {
    drawReveal()
  } else if (state == 'player') {
    drawPlayerReveal()
  }
}

function mousePressed() {
  if (state == 'intro') {
    startGame()
  } else if (state == 'score') {
    if (millis() - scoreShownAt > scoreBuffer) {
      state = 'reveal'
    }
  } else if (state == 'playing') {
    playerData.clicks++
    // clicks between rounds still count as effort
    if (pauseLeft > 0) {
      playerData.misses++
    } else if (current.capture(mouseX, mouseY)) {
      captured[roundNum] = true
      score++
      playerData.reactionTimes.push(current.age)
    } else if (current.hitDecoy(mouseX, mouseY)) {
      playerData.decoyClicks++
    } else {
      playerData.misses++
    }
  } else if (state == 'reveal') {
    if (overButton()) {
      selected = -1
      state = 'player'
    } else {
      // clicking a square opens it, clicking anywhere else closes it
      selected = squareAt(mouseX, mouseY)
    }
  } else if (state == 'player') {
    if (overButton()) {
      state = 'intro'
    }
  }
}

function startGame() {
  playerData = { clicks: 0, misses: 0, decoyClicks: 0, reactionTimes: [], mouseDistance: 0, startTime: millis(), timePlayed: 0 }
  captured = []
  selected = -1
  roundNum = 0
  score = 0
  current = new CommitSquare(roundNum)
  pauseLeft = roundPause
  state = 'playing'
}

function drawIntro() {
  noStroke()
  fill(30)
  // shrinks on narrow windows so the text doesn't run off the screen
  textSize(min(28, width / 30))
  textAlign(CENTER, CENTER)
  text('Welcome Agent. You are tasked with collecting data for our new model Unicron 5.5 Max to help with the training. ' +
    'This model is designed to compete with Claude Code and Codex so we need to target GitHub repositories for training data. ' +
    'AI models are only as good as their datasets so only click on green squares!!!',
    width * 0.1, height * 0.1, width * 0.8, height * 0.6)
  fill(120)
  textSize(14)
  text('Click to begin.', width / 2, height * 0.8)
}

function drawPlaying() {
  playerData.mouseDistance += dist(mouseX, mouseY, pmouseX, pmouseY)

  // capped so switching tabs doesn't skip a whole round
  let frame = min(deltaTime / 1000, 0.1)

  if (pauseLeft > 0) {
    pauseLeft -= frame
  } else {
    current.update(frame)
    if (current.isDone()) {
      roundNum++
      if (roundNum >= table.getRowCount()) {
        state = 'score'
        scoreShownAt = millis()
        playerData.timePlayed = (millis() - playerData.startTime) / 1000
        return
      }
      current = new CommitSquare(roundNum)
      pauseLeft = roundPause
    }
  }

  // the bar drains over the hours worked
  noStroke()
  fill(200, 60, 60)
  rect(0, 0, width * current.timeLeft(), 6)

  fill(120)
  textSize(14)
  textAlign(LEFT, TOP)
  text(current.date + '   ' + current.message, startX, 30)
  text((roundNum + 1) + ' of ' + table.getRowCount(), startX, 55)

  if (pauseLeft <= 0) {
    current.display()
  }
}

function drawScore() {
  noStroke()
  fill(30)
  textSize(28)
  textAlign(CENTER, CENTER)
  text('Score: ' + score + ' of ' + table.getRowCount(), width / 2, height / 2)
  // only show the prompt once clicking will actually work
  if (millis() - scoreShownAt > scoreBuffer) {
    fill(120)
    textSize(14)
    text('Click to continue.', width / 2, height / 2 + 40)
  }
}

function drawReveal() {
  noStroke()
  fill(30)
  textSize(28)
  textAlign(LEFT, TOP)
  text(table.getRowCount() + ' contributions', startX, 50)
  fill(120)
  textSize(14)
  text('You collected ' + score + '. Click a square to see what was lost.', startX, 90)

  let hovered = squareAt(mouseX, mouseY)

  // the hidden effort, only visible on commits that were collected
  // drawn first so the circles sit behind every square
  noStroke()
  for (let i = 0; i < table.getRowCount(); i++) {
    if (captured[i]) {
      let pos = squarePos(i)
      // starts at the square's size so even short commits show a ring,
      // sqrt makes the circle's area grow with the hours
      let ghostSize = map(sqrt(table.getNum(i, 'hours_worked')), 0, sqrt(30), boxSize, gap * 2)
      if (i == hovered || i == selected) {
        fill(200, 60, 60, 90)
      } else {
        fill(200, 60, 60, 18)
      }
      circle(pos.x + boxSize / 2, pos.y + boxSize / 2, ghostSize)
    }
  }

  // collected commits stay green, missed ones turn grey
  for (let i = 0; i < table.getRowCount(); i++) {
    let pos = squarePos(i)
    if (i == hovered || i == selected) {
      stroke(30)
    } else {
      noStroke()
    }
    if (captured[i]) {
      fill(64, 196, 99)
    } else {
      fill(200)
    }
    rect(pos.x, pos.y, boxSize, boxSize, 4)
  }

  if (hovered >= 0) {
    cursor(HAND)
  }

  drawCallouts()
  drawButton('See what was recorded about you')

  if (selected >= 0) {
    drawDetails(selected)
  }
}

// the same treatment as a commit, but for the person playing
function drawPlayerReveal() {
  noStroke()
  fill(30)
  textSize(28)
  textAlign(LEFT, TOP)
  text('1 player', startX, 50)
  fill(120)
  textSize(14)
  text('While you collected data, we were watching you.', startX, 90)

  let times = playerData.reactionTimes
  let fastest = 'none'
  let average = 'none'
  let slowest = 'none'
  if (times.length > 0) {
    let total = 0
    for (let t of times) {
      total += t
    }
    fastest = nf(min(times), 1, 2) + ' s'
    average = nf(total / times.length, 1, 2) + ' s'
    slowest = nf(max(times), 1, 2) + ' s'
  }

  // roughly 3780 pixels to a metre on a typical screen
  let metres = nf(playerData.mouseDistance / 3780, 1, 1)
  let minutes = floor(playerData.timePlayed / 60)
  let seconds = floor(playerData.timePlayed % 60)

  let lines = [
    '-- what your score shows --',
    'counted as:       ' + score + ' of ' + table.getRowCount() + ' collected',
    '',
    '-- what was left out --',
    'time played:      ' + minutes + ' min ' + seconds + ' s',
    'clicks:           ' + playerData.clicks,
    'missed clicks:    ' + playerData.misses,
    'decoys clicked:   ' + playerData.decoyClicks,
    'fastest catch:    ' + fastest,
    'average catch:    ' + average,
    'slowest catch:    ' + slowest,
    'mouse travelled:  ' + metres + ' m'
  ]

  textFont('monospace')
  textSize(16)
  fill(30)
  let lineHeight = 26
  for (let j = 0; j < lines.length; j++) {
    text(lines[j], startX, 160 + j * lineHeight)
  }

  text('Only your score was shown.', startX, 160 + (lines.length + 1) * lineHeight)

  drawButton('Play again')
}

// one button in the bottom left, shared by the last two screens
function buttonBounds() {
  return { x: startX, y: height - 80, w: 320, h: 44 }
}

function overButton() {
  let b = buttonBounds()
  return mouseX > b.x && mouseX < b.x + b.w && mouseY > b.y && mouseY < b.y + b.h
}

function drawButton(label) {
  let b = buttonBounds()
  let over = overButton()
  if (over) {
    cursor(HAND)
  }

  stroke(30)
  if (over) {
    fill(30)
  } else {
    fill(250)
  }
  rect(b.x, b.y, b.w, b.h, 6)

  noStroke()
  if (over) {
    fill(250)
  } else {
    fill(30)
  }
  textFont(titleFont)
  textSize(16)
  textAlign(CENTER, CENTER)
  text(label, b.x + b.w / 2, b.y + b.h / 2)
}

// how many squares fit on one line before wrapping
function perRow() {
  return max(1, floor((width - startX * 2) / gap))
}

function squarePos(i) {
  return {
    x: startX + (i % perRow()) * gap,
    y: startY + floor(i / perRow()) * gap * 2
  }
}

// index of the square under the point, or -1 if there isn't one
function squareAt(px, py) {
  for (let i = 0; i < table.getRowCount(); i++) {
    let pos = squarePos(i)
    if (px > pos.x && px < pos.x + boxSize && py > pos.y && py < pos.y + boxSize) {
      return i
    }
  }
  return -1
}

function shorten(message, maxLength) {
  if (message.length > maxLength) {
    return message.substring(0, maxLength) + '...'
  }
  return message
}

function isAI(author) {
  return author == 'Claude' || author.includes('[bot]')
}

// the two commits where lines of code and hours worked disagree the most
function drawCallouts() {
  let most = -1
  let least = -1
  let mostRate = 0
  let leastRate = 0
  for (let i = 0; i < table.getRowCount(); i++) {
    let hours = table.getNum(i, 'hours_worked')
    let added = table.getNum(i, 'lines_added')
    // merges add no lines, so they would always win "least"
    if (hours <= 0 || added <= 0) {
      continue
    }
    let rate = added / hours
    if (most == -1 || rate > mostRate) {
      most = i
      mostRate = rate
    }
    if (least == -1 || rate < leastRate) {
      least = i
      leastRate = rate
    }
  }

  let rows = ceil(table.getRowCount() / perRow())
  let y = startY + rows * gap * 2

  textFont('monospace')
  textSize(13)
  textAlign(LEFT, TOP)
  noStroke()
  fill(120)
  text('Most code per hour:   ' + calloutLine(most), startX, y)
  text('Least code per hour:  ' + calloutLine(least), startX, y + 22)
  fill(30)
  text('Both were counted as 1 contribution.', startX, y + 50)
}

function calloutLine(i) {
  let added = table.getNum(i, 'lines_added')
  let lineWord = added == 1 ? ' line' : ' lines'
  return '"' + shorten(table.getString(i, 'message'), 40) + '"  ' +
    added + lineWord + ' in ' + table.getString(i, 'hours_worked') + ' hours'
}

// panel showing what git recorded, then what it left out
function drawDetails(i) {
  let author = table.getString(i, 'author')

  let lines = [
    table.getString(i, 'date') + '  ' + table.getString(i, 'time'),
    '"' + shorten(table.getString(i, 'message'), 42) + '"',
    '',
    '-- what git recorded --',
    'counted as:     1 contribution',
    'lines added:    +' + table.getString(i, 'lines_added'),
    'lines deleted:  -' + table.getString(i, 'lines_deleted'),
    'files changed:  ' + table.getString(i, 'files_changed'),
    ''
  ]

  if (isAI(author)) {
    lines.push('credited to:    ' + author)
  } else {
    lines.push('author:         ' + author)
  }

  lines.push('')
  lines.push('-- what git left out --')

  if (!captured[i]) {
    // a missed commit only shows what the metrics show
    lines.push('never collected')
  } else {
    if (isAI(author)) {
      lines.push('human hours:    ' + table.getString(i, 'hours_worked'))
    } else {
      lines.push('hours worked:   ' + table.getString(i, 'hours_worked'))
    }
    lines.push('attempts:       ' + table.getString(i, 'attempts'))
    lines.push('searches:       ' + table.getString(i, 'searches'))
    lines.push('energy:         ' + table.getString(i, 'energy'))
    lines.push('gave up:        ' + table.getString(i, 'gave_up'))

    let note = table.getString(i, 'note').trim()
    if (note != '') {
      lines.push('')
      lines.push('note: ' + note)
    }
  }

  let lineHeight = 20
  let panelW = 420
  let panelH = lines.length * lineHeight + 30

  // open below the square, or above it if there isn't room
  let pos = squarePos(i)
  let px = min(pos.x, width - panelW - 10)
  let py = pos.y + boxSize + 10
  if (py + panelH > height - 10) {
    py = max(10, pos.y - panelH - 10)
  }

  stroke(30)
  fill(255, 245)
  rect(px, py, panelW, panelH, 6)

  noStroke()
  fill(30)
  textFont('monospace')
  textSize(14)
  textAlign(LEFT, TOP)
  for (let j = 0; j < lines.length; j++){
    text(lines[j], px + 15, py + 15 + j * lineHeight)
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight)
}
