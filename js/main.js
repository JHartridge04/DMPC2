let table
let canvas
let titleFont
let playerData
let captured = []

let dataCenterSound
let sparkleSound

// which square's panel is open on the end screens, -1 for none
let selected = -1

let boxSize = 40
let gap = 70
let startX = 80
let startY = 220

// squares stay below the round info at the top of the screen
let playTop = 110

// pause between rounds
let roundPause = 0.8

// intro -> playing -> score -> collected -> full
let state = 'intro'
let roundNum = 0
let current
let pauseLeft = 0
let score = 0

// stops clicks from the last round skipping past the score screen
let scoreBuffer = 2000
let scoreShownAt = 0

// "click faster" flash cap
let flashMinGap = 1 / 3
// flashes not shown yet, carried over when a round ends too soon
let flashesOwed = 0
let flashGap = 0
// counts down to the next flash starting
let nextFlashIn = 0
// counts down while the current flash is on screen
let flashOnLeft = 0

// lowest point of the end screen's content, so the button can sit below it
let contentBottom = 0

let artistStatement =
  'Every square is a commit from my team project last semester. I used Gitlog to get the recorded data from the commits which only returned the lines and files. ' +
  'The hours, attempts, searches, energy and the times we gave up were never tracked, so I logged mine ' +
  'afterwards as estimates and asked my teammates to do the same. The commits credited to Claude and ' +
  'Copilot still had a person spending time thinking through the additions behind them. As companies race to improve their efficiency and productivity, ' +
  'the human effort that made it is what gets lost. You just experienced a small scale version of that while playing since your score kept one ' +
  'number and threw the rest of the data away.'


async function setup() {
  table = await loadTable('js/commits.csv', ',', 'header')

  canvas = createCanvas(windowWidth, windowHeight)
  titleFont = await loadFont('tools/Blacklisted.ttf')

  dataCenterSound = await loadSound('tools/468355__gustavonishida__data_center.wav')
  sparkleSound = await loadSound('tools/880771__qvantor__sparkle-burst.wav')
}

function draw() {
  // uses last frame's content height, since resizing clears the canvas
  fitCanvas()
  contentBottom = 0

  background(250)
 
  textFont(titleFont)

  cursor(ARROW)

  if (state == 'intro') {
    drawIntro()
  } else if (state == 'playing') {
    drawPlaying()
  } else if (state == 'score') {
    drawScore()
  } else if (state == 'collected') {
    drawCollected()
  } else if (state == 'full') {
    drawFull()
  }
}

function mousePressed() {
  if (state == 'intro') {
    startGame()
  } else if (state == 'score') {
    if (millis() - scoreShownAt > scoreBuffer) {
      state = 'collected'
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
      sparkleSound.play()
    } else if (current.hitDecoy(mouseX, mouseY)) {
      playerData.decoyClicks++
    } else {
      playerData.misses++
    }
  } else if (state == 'collected' || state == 'full') {
    // an open panel can cover the button, so a click then only
    // switches or closes the panel
    if (selected < 0 && overButton()) {
      if (state == 'collected') {
        state = 'full'
      } else {
        state = 'intro'
      }
    } else {
      
      selected = squareAt(mouseX, mouseY)
    }
  }
}

function startGame() {
  playerData = { clicks: 0, misses: 0, decoyClicks: 0, reactionTimes: [], mouseDistance: 0, startTime: millis(), timePlayed: 0 }
  captured = []
  selected = -1
  roundNum = 0
  score = 0
  flashesOwed = 0
  startRound()
  state = 'playing'


  userStartAudio()
 
  dataCenterSound.loop()
  dataCenterSound.play()
}

function startRound() {
  current = new CommitSquare(roundNum)
  pauseLeft = roundPause

  // one more flash for every two rounds, added to any left over,
  // then spread evenly across this round
  flashesOwed += floor((roundNum + 1) / 2)
  if (flashesOwed > 0) {
    flashGap = max(flashMinGap, current.endTime / flashesOwed)
  }
  // the first flash starts as soon as the square appears
  nextFlashIn = 0
  flashOnLeft = 0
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

    // a flash counts as shown as soon as it starts
    nextFlashIn -= frame
    flashOnLeft -= frame
    if (flashesOwed > 0 && nextFlashIn <= 0 && !current.isDone()) {
      flashesOwed--
      flashOnLeft = flashGap / 2
      nextFlashIn += flashGap
    }

    if (current.isDone()) {
      roundNum++
      if (roundNum >= table.getRowCount()) {
        state = 'score'
        scoreShownAt = millis()
        playerData.timePlayed = (millis() - playerData.startTime) / 1000
        dataCenterSound.stop()
        return
      }
      startRound()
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
    // drawn before the squares
    if (clickFasterVisible()) {
      fill(200, 60, 60)
      textSize(min(72, width / 10))
      textAlign(CENTER, CENTER)
      text('Click faster', width / 2, height / 2)
    }
    current.display()
  }
}

function clickFasterVisible() {
  return flashOnLeft > 0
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

// first end screen: what the player collected, and what was collected about them
function drawCollected() {
  noStroke()
  fill(30)
  textSize(28)
  textAlign(LEFT, TOP)
  text('You collected ' + score, startX, 50)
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
  contentBottom = max(160 + lines.length * lineHeight, gridBottom())


  // the collected squares sit in the right half
  let grid = currentGrid()
  textSize(13)
  fill(120)
  if (grid.list.length > 0) {
    text('Click a square to see what was lost.', grid.x, 160)
  } else {
    text('You did not collect any squares.', grid.x, 160)
  }

  drawGrid()
  drawButton('See the full dataset')

  if (selected >= 0) {
    drawDetails(selected)
  }
}

// second end screen: every square, and the artist statement
function drawFull() {
  noStroke()
  fill(30)
  textSize(28)
  textAlign(LEFT, TOP)
  text(table.getRowCount() + ' contributions', startX, 50)
  fill(120)
  textSize(14)
  text('The full dataset. Every square can be opened now.', startX, 90)

  drawGrid()

  let y = gridBottom() + 50
  drawCallouts(y)

  textFont('monospace')
  textSize(14)
  textAlign(LEFT, TOP)
  fill(60)

  // wrapped by hand so we know how tall it ends up
  let statementLines = wrapLines(artistStatement, width - startX * 2)
  let lineHeight = 20
  for (let j = 0; j < statementLines.length; j++) {
    text(statementLines[j], startX, y + 65 + j * lineHeight)
  }
  contentBottom = y + 65 + statementLines.length * lineHeight

  drawButton('Play again')

  if (selected >= 0) {
    drawDetails(selected)
  }
}

// circles for the hidden effort, then the squares on top
function drawGrid() {
  let list = currentGrid().list
  let hovered = squareAt(mouseX, mouseY)

  // starts at the square's size so even short commits show a ring,
  // sqrt makes the circle's area grow with the hours
  noStroke()
  for (let i of list) {
    let pos = squarePos(i)
    let ghostSize = map(sqrt(table.getNum(i, 'hours_worked')), 0, sqrt(30), boxSize, gap * 2)
    if (i == hovered || i == selected) {
      fill(200, 60, 60, 90)
    } else {
      fill(200, 60, 60, 18)
    }
    circle(pos.x + boxSize / 2, pos.y + boxSize / 2, ghostSize)
  }

  // collected commits are green, missed ones grey
  for (let i of list) {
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
}

// one button in the bottom left, pushed below the content if it would overlap
function buttonBounds() {
  let y = max(windowHeight - 80, contentBottom + 30)
  return { x: startX, y: y, w: 320, h: 44 }
}

// grows the canvas past the window when the button sits below the fold,
// so the page scrolls instead of things overlapping
function fitCanvas() {
  let needed = windowHeight
  if (contentBottom > 0) {
    let b = buttonBounds()
    needed = max(windowHeight, b.y + b.h + 36)
  }
  if (width != windowWidth || height != needed) {
    resizeCanvas(windowWidth, needed)
  }
}

// splits text into lines no wider than maxWidth, using the current font
function wrapLines(str, maxWidth) {
  let words = str.split(' ')
  let lines = []
  let line = ''
  for (let w of words) {
    let attempt = line == '' ? w : line + ' ' + w
    if (line != '' && textWidth(attempt) > maxWidth) {
      lines.push(line)
      line = w
    } else {
      line = attempt
    }
  }
  if (line != '') {
    lines.push(line)
  }
  return lines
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

// which squares this screen shows
function currentGrid() {
  let list = []
  for (let i = 0; i < table.getRowCount(); i++) {
    if (state == 'full' || captured[i]) {
      list.push(i)
    }
  }
  if (state == 'collected') {
    return { list: list, x: width / 2, w: width / 2 - startX }
  }
  return { list: list, x: startX, w: width - startX * 2 }
}

// how many squares fit on one line before wrapping
function perRow(grid) {
  return max(1, floor(grid.w / gap))
}

function squarePos(i) {
  let grid = currentGrid()
  let k = grid.list.indexOf(i)
  return {
    x: grid.x + (k % perRow(grid)) * gap,
    y: startY + floor(k / perRow(grid)) * gap * 2
  }
}

// the bottom edge of the last row of squares
function gridBottom() {
  let grid = currentGrid()
  let rows = max(1, ceil(grid.list.length / perRow(grid)))
  return startY + (rows - 1) * gap * 2 + boxSize
}

// index of the square under the point, or -1 if there isn't one
function squareAt(px, py) {
  for (let i of currentGrid().list) {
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
function drawCallouts(y) {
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

  textFont('monospace')
  textSize(13)
  textAlign(LEFT, TOP)
  noStroke()
  fill(120)
  text('Most code per hour:   ' + calloutLine(most), startX, y)
  text('Least code per hour:  ' + calloutLine(least), startX, y + 22)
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
    '"' + shorten(table.getString(i, 'message'), 42) + '"'
  ]
  if (!captured[i]) {
    lines.push('(you did not collect this one)')
  }

  lines.push('')
  lines.push('-- what git recorded --')
  lines.push('counted as:     1 contribution')
  lines.push('lines added:    +' + table.getString(i, 'lines_added'))
  lines.push('lines deleted:  -' + table.getString(i, 'lines_deleted'))
  lines.push('files changed:  ' + table.getString(i, 'files_changed'))
  lines.push('')

  if (isAI(author)) {
    lines.push('credited to:    ' + author)
  } else {
    lines.push('author:         ' + author)
  }

  lines.push('')
  lines.push('-- what git left out --')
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
