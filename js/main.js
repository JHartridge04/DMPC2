let table
let canvas


let boxSize = 40
let gap = 70
let startX = 80
let startY = 220

// squares stay below the round info at the top of the screen
let playTop = 110

// pause between rounds
let roundPause = 0.8

// intro -> playing -> score -> reveal
let state = 'intro'
let roundNum = 0
let current
let pauseLeft = 0
let score = 0


async function setup() {
  table = await loadTable('js/commits.csv', ',', 'header')

  canvas = createCanvas(windowWidth, windowHeight)
  let font = await loadFont('Blacklisted.ttf')
  textFont(font)

}

function draw() {
  background(250)

  if (state == 'intro') {
    drawIntro()
  } else if (state == 'playing') {
    drawPlaying()
  } else if (state == 'score') {
    drawScore()
  } else if (state == 'reveal') {
    drawReveal()
  }
}

function mousePressed() {
  if (state == 'intro') {
    startGame()
  } else if (state == 'score') {
    state = 'reveal'
  }
}

function startGame() {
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
  // giving text() a width and height makes it wrap inside that box
  text('Welcome Agent. You are tasked with collecting data for our new model Unicron 5.5 Max to help with the training. ' +
    'This model is designed to compete with Claude Code and Codex so we need to target GitHub repositories for training data. ' +
    'AI models are only as good as their datasets so only click on green squares!!!',
    width * 0.1, height * 0.1, width * 0.8, height * 0.6)
  fill(120)
  textSize(14)
  text('Click to begin.', width / 2, height * 0.8)
}

function drawPlaying() {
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
  fill(120)
  textSize(14)
  text('Click to continue.', width / 2, height / 2 + 40)
}

function drawReveal() {
  // how many squares fit on one line before wrapping
  let perRow = max(1, floor((width - startX * 2) / gap))
  let hovered = -1


  noStroke()
  fill(30)
  textSize(28)
  textAlign(LEFT, TOP)
  text(table.getRowCount() + ' contributions', startX, 50)
  fill(120)
  textSize(14)
  text('Every square looks the same. Hover to see what is lost.', startX, 90)

  for (let i = 0; i < table.getRowCount(); i++){
    let x = startX + (i % perRow) * gap
    let y = startY + floor(i / perRow) * gap * 2

    let hours = table.getNum(i, 'hours_worked')
    let over = mouseX > x && mouseX < x + boxSize && mouseY > y && mouseY < y + boxSize
    if (over) {
      hovered = i
    }

    // faint circle sized by hours worked
    let ghostSize = map(hours, 0, 20, 0, 260)
    noStroke()
    if (over) {
      fill(200, 60, 60, 90)
    } else {
      fill(200, 60, 60, 18)
    }
    circle(x + boxSize / 2, y + boxSize / 2, ghostSize)

    // the visible data point: every commit is the same green square
    if (over) {
      stroke(30)
    } else {
      noStroke()
    }
    fill(64, 196, 99)
    rect(x, y, boxSize, boxSize, 4)
  }

  if (hovered >= 0) {
    drawDetails(hovered)
  }
}

// panel showing everything the square leaves out
function drawDetails(i) {
  // shorten long commit messages so they fit in the panel
  let message = table.getString(i, 'message')
  if (message.length > 42) {
    message = message.substring(0, 42) + '...'
  }

  let lines = [
    table.getString(i, 'date') + '  ' + table.getString(i, 'time'),
    '"' + message + '"',
    '',
    'counted as:     1 contribution',
    '',
    'hours worked:   ' + table.getString(i, 'hours_worked'),
    'attempts:       ' + table.getString(i, 'attempts'),
    'searches:       ' + table.getString(i, 'searches'),
    'energy:         ' + table.getString(i, 'energy'),
    'gave up:        ' + table.getString(i, 'gave_up'),
    'lines added:    +' + table.getString(i, 'lines_added'),
    'lines deleted:  -' + table.getString(i, 'lines_deleted')
  ]

  let note = table.getString(i, 'note').trim()
  if (note != '') {
    lines.push('')
    lines.push('note: ' + note)
  }

  let lineHeight = 20
  let panelW = 420
  let panelH = lines.length * lineHeight + 30

  
  let px = min(mouseX + 20, width - panelW - 10)
  let py = min(mouseY + 20, height - panelH - 10)

  stroke(30)
  fill(255, 245)
  rect(px, py, panelW, panelH, 6)

  noStroke()
  fill(30)
  textSize(14)
  textAlign(LEFT, TOP)
  for (let j = 0; j < lines.length; j++){
    text(lines[j], px + 15, py + 15 + j * lineHeight)
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight)
}
