function Icon(props) {
  var name = props.name
  var size = props.size || 16
  var children = []
  if (name === 'search') {
    children = [h('circle', { key: 'c', cx: 11, cy: 11, r: 6.5 }), h('path', { key: 'p', d: 'm16 16 4 4' })]
  } else if (name === 'plus') {
    children = [h('path', { key: 'p', d: 'M12 5v14M5 12h14' })]
  } else if (name === 'settings') {
    children = [
      h('circle', { key: 'c', cx: 12, cy: 12, r: 3 }),
      h('path', { key: 'p', d: 'M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1A1.7 1.7 0 0 0 9 4.6 1.7 1.7 0 0 0 10 3V2.8h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z' }),
    ]
  } else if (name === 'refresh') {
    children = [h('path', { key: 'a', d: 'M20 7v5h-5M4 17v-5h5' }), h('path', { key: 'b', d: 'M6.1 9a7 7 0 0 1 11.4-2L20 9M4 15l2.5 2A7 7 0 0 0 18 15' })]
  } else if (name === 'copy') {
    children = [h('rect', { key: 'r', x: 8, y: 8, width: 11, height: 11, rx: 2 }), h('path', { key: 'p', d: 'M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2' })]
  } else if (name === 'edit') {
    children = [h('path', { key: 'p', d: 'm14.5 5.5 4 4M5 19l3.4-.8L19 7.6 16.4 5 5.8 15.6 5 19Z' })]
  } else if (name === 'trash') {
    children = [h('path', { key: 'p', d: 'M5 7h14M10 11v6M14 11v6M8 7l1-3h6l1 3M7 7l1 13h8l1-13' })]
  } else if (name === 'clock') {
    children = [h('circle', { key: 'c', cx: 12, cy: 12, r: 8.5 }), h('path', { key: 'p', d: 'M12 7v5l3 2' })]
  } else if (name === 'external') {
    children = [h('path', { key: 'p', d: 'M9 5H5v14h14v-4M14 4h6v6M20 4l-9 9' })]
  } else if (name === 'close') {
    children = [h('path', { key: 'p', d: 'm6 6 12 12M18 6 6 18' })]
  } else if (name === 'chevron') {
    children = [h('path', { key: 'p', d: 'm7 10 5 5 5-5' })]
  } else if (name === 'chevrons') {
    children = [h('path', { key: 'a', d: 'm8 9 4-4 4 4' }), h('path', { key: 'b', d: 'm8 15 4 4 4-4' })]
  } else if (name === 'check') {
    children = [h('path', { key: 'p', d: 'm5 12 4 4L19 6' })]
  } else if (name === 'warning') {
    children = [h('path', { key: 'a', d: 'M12 4 3.5 19h17L12 4Z' }), h('path', { key: 'b', d: 'M12 9v4M12 16.5h.01' })]
  } else if (name === 'grid') {
    children = [
      h('rect', { key: 'a', x: 4, y: 4, width: 6.5, height: 6.5, rx: 1.5 }),
      h('rect', { key: 'b', x: 13.5, y: 4, width: 6.5, height: 6.5, rx: 1.5 }),
      h('rect', { key: 'c', x: 4, y: 13.5, width: 6.5, height: 6.5, rx: 1.5 }),
      h('rect', { key: 'd', x: 13.5, y: 13.5, width: 6.5, height: 6.5, rx: 1.5 }),
    ]
  } else if (name === 'note') {
    children = [
      h('path', { key: 'a', d: 'M6 4h9.5L19 7.5V20H6V4Z' }),
      h('path', { key: 'b', d: 'M15 4v4h4M9 11h6M9 15h4' }),
    ]
  } else if (name === 'pin') {
    children = [
      h('path', { key: 'a', d: 'M15 4.5 19.5 9l-3 3 .5 3.5-2.5-2.5L10 17.5 6.5 14l4.5-4.5L8.5 7 12 7.5l3-3Z' }),
      h('path', { key: 'b', d: 'm9.5 14.5-4.5 4.5' }),
    ]
  } else if (name === 'promote') {
    children = [
      h('path', { key: 'a', d: 'M7 17 17 7M9 7h8v8' }),
    ]
  } else if (name === 'cloud') {
    children = [
      h('path', { key: 'a', d: 'M7.5 18h9.2a4.3 4.3 0 0 0 .8-8.5 5.5 5.5 0 0 0-10.6-1A3.8 3.8 0 0 0 7.5 18Z' }),
    ]
  } else if (name === 'shield') {
    children = [
      h('path', { key: 'a', d: 'M12 3.5 5 6.3v5.4c0 4.4 3 7.7 7 8.8 4-1.1 7-4.4 7-8.8V6.3L12 3.5Z' }),
      h('path', { key: 'b', d: 'm9.2 12.2 1.9 1.9 3.8-4' }),
    ]
  } else if (name === 'sliders') {
    children = [
      h('path', { key: 'a', d: 'M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12M20 17h0' }),
      h('circle', { key: 'b', cx: 16, cy: 7, r: 2 }),
      h('circle', { key: 'c', cx: 10, cy: 12, r: 2 }),
      h('circle', { key: 'd', cx: 18, cy: 17, r: 2 }),
    ]
  } else if (name === 'folder') {
    children = [
      h('path', { key: 'a', d: 'M3.5 7.5A2 2 0 0 1 5.5 5.5h4l2 2h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-9.5Z' }),
    ]
  } else if (name === 'link') {
    children = [
      h('path', { key: 'a', d: 'M10 13.5a4.5 4.5 0 0 0 6.4.1l2.1-2.1a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2' }),
      h('path', { key: 'b', d: 'M14 10.5a4.5 4.5 0 0 0-6.4-.1l-2.1 2.1a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2' }),
    ]
  } else if (name === 'terminal') {
    children = [
      h('rect', { key: 'r', x: 3.5, y: 5, width: 17, height: 14, rx: 2.5 }),
      h('path', { key: 'a', d: 'm7.5 10 2.5 2.5-2.5 2.5M12.5 15h4' }),
    ]
  } else {
    children = [h('path', { key: 'p', d: 'M7 6.5h10M7 11.5h7M7 16.5h4' })]
  }
  return h('svg', {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: props.weight || 1.8,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true',
  }, children)
}

function PromptIcon(props) {
  var size = (props && props.size) || 18
  return h('svg', {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    'data-icon': 'open-book',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.65,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true',
  },
  h('path', { key: 'left-page', d: 'M4.5 6.2c2.7-1.4 5.2-1.2 7.5.6v11c-2.3-1.8-4.8-2-7.5-.6z' }),
  h('path', { key: 'right-page', d: 'M19.5 6.2c-2.7-1.4-5.2-1.2-7.5.6v11c2.3-1.8 4.8-2 7.5-.6z' }))
}

function ChoiceSelect(props) {
  var openHook = useState(false)
  var open = openHook[0]
  var setOpen = openHook[1]
  var ref = useRef(null)
  var options = props.options || []
  var selected = options.filter((item) => String(item.value) === String(props.value))[0] || options[0]

  useEffect(() => {
    if (!open) return undefined
    function onPointerDown(event) {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false)
    }
    function onKey(event) {
      if (event.key === 'Escape') {
        event.stopPropagation()
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return h('div', { className: 'pv-pro-select' + (open ? ' open' : '') + (props.up ? ' up' : '') + (props.small ? ' small' : ''), ref: ref },
    h('button', {
      type: 'button',
      className: 'pv-pro-select-trigger',
      'aria-haspopup': 'listbox',
      'aria-expanded': open ? 'true' : 'false',
      onClick: () => setOpen(!open),
      onKeyDown: (event) => {
        if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          setOpen(true)
        }
      },
    },
    selected ? h('span', { className: 'pv-pro-select-value' }, selected.label) : null,
    h('svg', { className: 'pv-pro-select-chevron', width: 12, height: 12, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' },
      h('path', { d: 'm7 10 5 5 5-5' }))),
    open ? h('div', { className: 'pv-pro-selectmenu', role: 'listbox', 'aria-label': props.label || '选择' },
      options.map((item) => {
        var active = selected && item.value === selected.value
        return h('button', {
          key: item.value,
          type: 'button',
          role: 'option',
          'aria-selected': active ? 'true' : 'false',
          className: 'pv-pro-selectoption' + (active ? ' active' : ''),
          onClick: () => {
            setOpen(false)
            if (typeof props.onChange === 'function') props.onChange(item.value)
          },
        },
        h('span', null, item.label),
        active ? h(Icon, { name: 'check', size: 12 }) : null)
      })) : null)
}
