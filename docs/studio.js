const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const mediaRoot = new URL('./media/', document.currentScript.src)

const work = [
  {
    id: 'cyber-code', title: 'Cyber Code', practice: '字体 / 纹样 / 书籍 / 空间设计', width: 1536, height: 1024,
    cover: 'pattern-cover.webp',
    alt: '米白底上排着 Cyber Code 的自制字标和三组蓝金纹样',
    text: '从伊斯兰建筑的几何纹样与书法中提取视觉元素，将网络上未经核实的「权威建议」汇成一本书，并把它置于沉浸式空间中央。作品借由庄重的形式，追问信息的可信度。',
    boards: [
      [1, '项目缘起'], [2, '概念与视觉调研'], [3, '字体设计'],
      [4, '纹样设计'], [5, '书籍与装帧'], [6, '空间展陈'],
    ],
  },
  {
    id: 'depressing-feast', title: 'Depressing Feast', practice: '油画 / 装置', width: 1536, height: 1024,
    alt: '浅色桌布上，绷紧的红线拉扯着裂开的青花瓷盘',
    text: '从童年参加家宴时被比较、被要求表演的经验出发，用油画、瓷盘碎片与红线重构餐桌场景，讨论一些习以为常的餐桌礼节如何影响孩子。',
    boards: [
      [7, '项目缘起'], [8, '灵感与研究'], [9, '草图与制作过程'],
      [10, '初步成果与陶瓷实验'], [11, '装置展出'],
    ],
  },
  {
    id: 'city-memory', title: 'City Memory', practice: '实验影像 / 虚拟展览', width: 1536, height: 1024,
    alt: '一台旧电视播放着深圳城中村街景，四周拼贴着旧照片和亮色零食包装',
    text: '从深圳年轻一代的童年记忆出发，经由访谈收集零食包装、街景和旧广告等反复出现的线索，再将它们编入实验影像与虚拟展览「深圳记忆仓库」。',
    links: [
      ['观看实验影像', 'https://b23.tv/QBobaT1'],
      ['进入虚拟展览', 'https://newart.city/show/space-190'],
    ],
    boards: [
      [12, '项目缘起'], [13, '灵感与影像研究'], [14, '访谈与实地调研'],
      [15, '分镜与实验影像'], [16, '深圳记忆仓库'],
    ],
  },
  {
    id: 'its-all-for-you', title: 'It’s All For You', practice: '丙烯绘画', width: 1536, height: 1024,
    alt: '丙烯插画中，两只手用一根红线牵动棋盘上的木棋子',
    text: '以「都是为你好」这句话为出发点，探讨家庭教育中通过愧疚施加的压力。六幅丙烯绘画以红线串联，将亲密关系里的控制与负担转化为具体的形象。',
    boards: [
      [17, '系列概览'], [18, '思维导图与研究'], [19, '苹果核'],
      [20, '丙烯绘画组图'], [21, 'The Yoke of Growth 与 Gambling'],
    ],
  },
]
const information = {
  info: ['关于作品集', '潘志龙的个人作品集，收录四个 2024 年创作项目，涵盖视觉设计、空间装置、实验影像与绘画。'],
  credits: ['作品来源', '项目名称与正文展板由潘志龙提供。Cyber Code 的封面由原稿中的字标与纹样重新编排。其余三张封面是根据项目主题生成的插图。项目介绍为原文的中文节选与整理。'],
}

const panel = document.querySelector('#panel')
const panelTitle = document.querySelector('#panel-title')
const panelContent = document.querySelector('#panel-content')
const panelHeader = panelTitle.parentElement
const close = document.querySelector('#close-panel')
const orbitCards = document.querySelector('.opening-cards')
if (orbitCards && location.hash === '#work') location.replace('works/')
let launchButton
let returnCard
let projectFlight
let closingPanel = false
let projectScrollFrame = 0

function node(tag, text) {
  const element = document.createElement(tag)
  element.textContent = text
  return element
}

function workImage(project, alt = project.alt) {
  const image = document.createElement('img')
  image.src = new URL(`${project.id}/${project.cover ?? 'portfolio-cover.webp'}`, mediaRoot)
  image.width = project.width
  image.height = project.height
  image.alt = alt
  return image
}

// The X and Y coordinates place each card in the reference plane at depth 1.
const placements = [
  { project: 'city-memory', x: 49, y: 4, mobileX: 30, mobileY: 6, depth: 1.13, size: .76 },
  { project: 'cyber-code', x: 74, y: 20, mobileX: 74, mobileY: 25, depth: .96, size: .99 },
  { project: 'depressing-feast', x: 24, y: 47, mobileX: 22, mobileY: 42, depth: 1.03, size: 1.02 },
  { project: 'its-all-for-you', x: 81, y: 63, mobileX: 74, mobileY: 62, depth: 1.10, size: .99 },
  { project: 'cyber-code', x: 43, y: 74, mobileX: 25, mobileY: 73, depth: 1.16, size: .77 },
  { project: 'city-memory', x: 25, y: 70, mobileX: 21, mobileY: 72, depth: 2.77, size: .97 },
  { project: 'its-all-for-you', x: 78, y: 9, mobileX: 79, mobileY: 10, depth: 2.87, size: 1.04 },
  { project: 'depressing-feast', x: 24, y: 13, mobileX: 23, mobileY: 13, depth: 2.97, size: .87 },
  { project: 'cyber-code', x: 80, y: 76, mobileX: 76, mobileY: 77, depth: 3.07, size: .93 },
  { project: 'city-memory', x: 68, y: 43, mobileX: 74, mobileY: 40, depth: 3.20, size: .89 },
  { project: 'depressing-feast', x: 38, y: 74, mobileX: 25, mobileY: 75, depth: 3.32, size: .92 },
  { project: 'its-all-for-you', x: 43, y: 8, mobileX: 32, mobileY: 7, depth: 3.45, size: .93 },
]

if (orbitCards) {
  placements.forEach(({ project, x, y, mobileX, mobileY, depth, size }) => {
    const entry = work.find(item => item.id === project)
    const card = node('button', '')
    card.type = 'button'
    card.className = 'orbit-card'
    card.dataset.panel = entry.id
    card.dataset.depth = depth
    card.inert = depth > 2
    card.style.setProperty('--card-x', x + '%')
    card.style.setProperty('--card-y', y + '%')
    card.style.setProperty('--card-mobile-x', mobileX + '%')
    card.style.setProperty('--card-mobile-y', mobileY + '%')
    card.style.setProperty('--card-size', size)
    const title = node('span', entry.title)
    title.lang = 'en'
    card.append(workImage(entry, ''), title)
    orbitCards.append(card)
  })
}

const workGrid = document.querySelector('.work-grid')
if (workGrid) {
  for (const project of work) {
    const card = node('button', '')
    card.className = 'work-card'
    card.type = 'button'
    card.dataset.panel = project.id
    const title = node('strong', project.title)
    title.lang = 'en'
    const category = node('small', project.practice)
    const description = node('span', '')
    description.append(title, category)
    const arrow = node('span', '')
    arrow.className = 'arrow arrow-up'
    arrow.setAttribute('aria-hidden', 'true')
    const label = node('span', '')
    label.className = 'card-label'
    label.append(description, arrow)
    const image = workImage(project, '')
    image.loading = 'lazy'
    card.append(image, label)
    workGrid.append(card)
  }
}

function projectDestination(key) {
  if (launchButton.dataset.panel === key && !launchButton.inert) return launchButton
  const counterparts = launchButton.matches('.orbit-card')
    ? orbitCards.children
    : launchButton.parentElement.querySelectorAll('.work-card')
  return Array.from(counterparts).find(card => card.dataset.panel === key && !card.inert)
}

function imageFrame(image, card) {
  const bounds = image.getBoundingClientRect()
  const fromOrbit = card?.matches('.orbit-card')
  return {
    left: bounds.x + 'px',
    top: bounds.y + 'px',
    width: bounds.width + 'px',
    height: bounds.height + 'px',
    filter: card ? getComputedStyle(image).filter : 'none',
    opacity: fromOrbit ? Number(getComputedStyle(card).opacity) * Number(getComputedStyle(orbitCards).opacity) : 1,
  }
}

function flyProjectImage(card, detailImage, returning = false) {
  const thumbnail = card.querySelector('img')
  const floatingFrame = imageFrame(thumbnail, card)
  const detailFrame = imageFrame(detailImage)
  const image = thumbnail.cloneNode()
  image.className = 'project-flight'
  image.setAttribute('aria-hidden', 'true')
  panel.append(image)
  card.dataset.imageInFlight = ''
  detailImage.dataset.imageInFlight = ''
  const frames = [floatingFrame, detailFrame]
  if (returning) frames.reverse()
  const flight = image.animate(frames, {
    duration: returning ? 580 : 705,
    easing: returning ? 'cubic-bezier(.36,0,.22,1)' : 'cubic-bezier(.22,.72,.16,1)',
    fill: 'both',
  })
  return flight.finished.catch(() => {}).then(() => {
    image.remove()
    delete card.dataset.imageInFlight
    delete detailImage.dataset.imageInFlight
  })
}

function readerButton(label, destination) {
  const button = node('button', label)
  button.type = 'button'
  button.className = 'project-reader-button'
  button.dataset.projectScroll = destination
  return button
}

function projectStory(project) {
  const story = node('article', '')
  story.className = 'project-story'
  for (const [page, title] of project.boards) {
    const filename = new URL(project.id + '/board-' + String(page).padStart(2, '0'), mediaRoot).href
    const section = node('section', '')
    section.className = 'project-study'
    const heading = node('h3', title)
    heading.tabIndex = -1

    const copy = node('div', '')
    copy.className = 'project-study-copy'
    const view = node('a', '查看大图 ↗')
    view.className = 'project-board-link'
    view.href = filename + '.webp'
    view.target = '_blank'
    view.rel = 'noopener'
    view.setAttribute('aria-label', '在新标签页查看「' + title + '」')
    copy.append(heading, view)

    const media = node('figure', '')
    media.className = 'project-study-media'
    const image = document.createElement('img')
    image.src = filename + '-1640.webp'
    image.srcset = image.src + ' 1640w, ' + filename + '.webp 3409w'
    image.sizes = '(max-width: 850px) 100vw, 93vw'
    image.alt = project.title + '｜' + title
    image.width = 3409
    image.height = 1705
    image.loading = 'lazy'
    image.decoding = 'async'
    media.append(image)
    section.append(copy, media)
    story.append(section)
  }

  const footer = node('footer', '')
  footer.className = 'project-story-footer'
  footer.append(readerButton('回到封面 ↑', 'cover'))
  story.append(footer)
  return story
}

function coverProject(project, index) {
  panel.dataset.project = project.id
  panelTitle.textContent = project.title
  panelTitle.lang = 'en'
  const cover = node('section', '')
  cover.className = 'project-strip project-cover'
  cover.append(node('p', '2024 · ' + project.practice), panelTitle)

  const image = workImage(project)
  const visual = node('div', '')
  visual.className = 'project-strip project-visual'
  visual.style.setProperty('--art-ratio', project.width / project.height)
  visual.append(image)

  const notes = node('section', '')
  notes.className = 'project-strip project-notes'
  const navigation = node('nav', '')
  navigation.className = 'panel-nav'
  navigation.setAttribute('aria-label', '切换作品')
  for (const [label, offset] of [['← 上一个', -1], ['下一个 →', 1]]) {
    const button = node('button', label)
    button.type = 'button'
    button.dataset.panel = work[(index + offset + work.length) % work.length].id
    navigation.append(button)
  }
  notes.append(node('p', project.text))
  if (project.links) {
    const links = node('div', '')
    links.className = 'project-external-links'
    for (const [label, url] of project.links) {
      const link = node('a', label + ' ↗')
      link.href = url
      link.target = '_blank'
      link.rel = 'noopener'
      links.append(link)
    }
    notes.append(links)
  }
  notes.append(readerButton('浏览作品 ↓', 'story'), navigation)
  const sheet = node('div', '')
  sheet.className = 'project-sheet'
  sheet.append(cover, visual, notes)
  panelContent.append(sheet, projectStory(project))
  return image
}

function paintProjectScroll() {
  projectScrollFrame = 0
  if (!panel.open || !panel.dataset.project) return
  const viewport = panel.getBoundingClientRect()
  const progress = panel.scrollTop / Math.max(1, panel.scrollHeight - panel.clientHeight)
  const studies = Array.from(panelContent.querySelectorAll('.project-study'), section => {
    const media = section.querySelector('.project-study-media').getBoundingClientRect()
    const travel = Math.min(1, Math.max(0, (viewport.bottom - media.top) / (viewport.height + media.height)))
    const arrival = Math.min(1, Math.max(0, (viewport.bottom - media.top) / (viewport.height * .33)))
    return { section, drift: (.5 - travel) * Math.min(84, media.height * .13), arrival }
  })
  panel.style.setProperty('--project-progress', progress)
  studies.forEach(({ section, drift, arrival }) => {
    section.style.setProperty('--study-drift', drift + 'px')
    section.style.setProperty('--study-arrival', arrival)
  })
}

function scheduleProjectScroll() {
  if (!projectScrollFrame && panel.open && panel.dataset.project) {
    projectScrollFrame = requestAnimationFrame(paintProjectScroll)
  }
}

function returnToCover() {
  const from = panel.scrollTop
  if (from < 1) return
  return new Promise(resolve => {
    const start = performance.now()
    function step(now) {
      const elapsed = Math.max(0, Math.min(1, (now - start) / 290))
      panel.scrollTop = from * (1 - elapsed) ** 3
      if (elapsed < 1) requestAnimationFrame(step)
      else resolve()
    }
    requestAnimationFrame(step)
  })
}

function slideProject(returning, scene) {
  const strips = Array.from(panelContent.querySelectorAll('.project-strip'))
  const animations = strips.map((strip, i) => {
    const raised = { transform: 'translateY(-100dvh)' }
    const settled = { transform: 'translateY(0)' }
    return strip.animate(returning ? [settled, raised] : [raised, settled], {
      duration: returning ? 490 : 610,
      delay: returning ? (strips.length - 1 - i) * 62 : i * 76,
      easing: returning ? 'cubic-bezier(.44,0,.24,1)' : 'cubic-bezier(.24,.74,.24,1)',
      fill: 'both',
    })
  })
  if (scene) {
    const pushed = { transform: 'translateY(33svh)', filter: 'brightness(.62)' }
    const atRest = { transform: 'translateY(0)', filter: 'brightness(1)' }
    animations.push(scene.animate(returning ? [pushed, atRest] : [atRest, pushed], {
      duration: returning ? 574 : 645,
      easing: 'cubic-bezier(.28,.73,.22,1)',
      fill: 'both',
    }))
  }
  return animations
}

function showPanel(key, trigger) {
  if (closingPanel || projectFlight) return
  const openingPanel = !panel.open
  if (openingPanel) launchButton = trigger
  panelContent.replaceChildren()
  const index = work.findIndex(project => project.id === key)
  let image
  if (index >= 0) {
    returnCard = projectDestination(key)
    image = coverProject(work[index], index)
  } else {
    returnCard = null
    delete panel.dataset.project
    panelHeader.prepend(panelTitle)
    const [title, text] = information[key]
    panelTitle.textContent = title
    panelTitle.removeAttribute('lang')
    panelContent.append(node('p', text))
  }
  if (image && !reduced.matches) panel.dataset.motion = openingPanel ? 'arriving' : 'switching'
  if (openingPanel) panel.showModal()
  panel.scrollTop = 0
  close.focus({ preventScroll: true })
  scheduleProjectScroll()
  if (image && !reduced.matches) {
    const sharedImage = openingPanel && returnCard ? flyProjectImage(returnCard, image) : null
    const scene = openingPanel ? launchButton.closest('#opening, .shell') : null
    const slides = slideProject(false, scene)
    projectFlight = Promise.allSettled([sharedImage, ...slides.map(animation => animation.finished)])
      .then(() => {
        slides.forEach(animation => animation.cancel())
        delete panel.dataset.motion
        projectFlight = null
      })
  }
}

async function closePanel() {
  if (closingPanel) return
  closingPanel = true
  await projectFlight
  const image = panelContent.querySelector('img')
  if (image && !reduced.matches) {
    await returnToCover()
    panel.dataset.motion = 'returning'
    const bounds = returnCard?.getBoundingClientRect()
    const visible = bounds && bounds.bottom > 0 && bounds.top < innerHeight && bounds.right > 0 && bounds.left < innerWidth
    const sharedImage = visible ? flyProjectImage(returnCard, image, true) : null
    const slides = slideProject(true, launchButton.closest('#opening, .shell'))
    await Promise.allSettled([sharedImage, ...slides.map(animation => animation.finished)])
    slides.forEach(animation => animation.cancel())
  }
  panel.close()
  delete panel.dataset.motion
  delete panel.dataset.project
  closingPanel = false
}

document.addEventListener('click', event => {
  const trigger = event.target.closest('button[data-panel]')
  if (trigger) showPanel(trigger.dataset.panel, trigger)
})
close.addEventListener('click', closePanel)
panel.addEventListener('cancel', event => {
  event.preventDefault()
  closePanel()
})
panel.addEventListener('scroll', scheduleProjectScroll, { passive: true })
window.addEventListener('resize', scheduleProjectScroll)
panel.addEventListener('click', event => {
  const control = event.target.closest('[data-project-scroll]')
  if (!control || projectFlight || closingPanel) return
  const story = control.dataset.projectScroll === 'story'
    ? panelContent.querySelector('.project-story')
    : null
  const top = story ? panel.scrollTop + story.getBoundingClientRect().top - panel.getBoundingClientRect().top : 0
  panel.scrollTo({ top, behavior: reduced.matches ? 'instant' : 'smooth' })
  const focusTarget = story ? story.querySelector('h3') : panelContent.querySelector('[data-project-scroll="story"]')
  focusTarget.focus({ preventScroll: true })
})
panel.addEventListener('close', () => {
  const returnFocus = returnCard && !returnCard.inert ? returnCard : launchButton
  returnFocus?.focus({ preventScroll: true })
})
