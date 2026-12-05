window.__ModuleLoader__.load({
  id: 'dsh-plugin-chao-card-style',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const PANEL_ID = 'chao-card-style'
    const API = '/chao-card-style/api'
    const C = {
      text: '#1f2328', muted: '#6b7280', line: '#e5e7eb', bg: '#ffffff',
      soft: '#f7f7f8', accent: '#9b1c1c', ok: '#1c6b3a', warn: '#b45309'
    }
    const S = {
      page: { height: '100%', overflow: 'auto', padding: '18px 20px', background: C.bg, color: C.text, fontFamily: 'system-ui, -apple-system, "Segoe UI", "Microsoft YaHei", sans-serif', boxSizing: 'border-box' },
      h1: { margin: '0 0 4px', fontSize: 18, fontWeight: 700 },
      sub: { margin: '0 0 14px', fontSize: 12, color: C.muted, lineHeight: 1.6 },
      bar: { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12 },
      input: { flex: '1 1 220px', minWidth: 160, padding: '7px 10px', fontSize: 12, border: '1px solid ' + C.line, borderRadius: 8, outline: 'none', background: '#fff', color: C.text },
      button: (primary) => ({ padding: '7px 12px', fontSize: 12, border: '1px solid ' + (primary ? C.accent : C.line), borderRadius: 8, background: primary ? C.accent : '#fff', color: primary ? '#fff' : C.text, cursor: 'pointer' }),
      summary: { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', margin: '4px 0 12px', fontSize: 12, color: C.muted },
      pill: (fg, bg) => ({ display: 'inline-block', padding: '2px 7px', borderRadius: 999, background: bg, color: fg, fontSize: 11, fontWeight: 600 }),
      card: { border: '1px solid ' + C.line, borderRadius: 10, marginBottom: 8, overflow: 'hidden', background: '#fff' },
      head: { display: 'flex', gap: 8, alignItems: 'center', padding: '9px 11px', cursor: 'pointer' },
      name: { fontSize: 13, fontWeight: 600, flex: '1 1 auto' },
      meta: { fontSize: 11, color: C.muted },
      body: { borderTop: '1px solid ' + C.line, padding: '9px 11px', background: C.soft },
      issue: { padding: '6px 0', borderBottom: '1px dashed ' + C.line },
      msg: { fontSize: 12, lineHeight: 1.55 },
      code: { margin: '6px 0 0', padding: '8px 10px', background: '#fff', border: '1px solid ' + C.line, borderRadius: 8, fontSize: 12, lineHeight: 1.6, whiteSpace: 'pre-wrap', wordBreak: 'break-word' },
      empty: { padding: '22px 0', textAlign: 'center', color: C.ok, fontSize: 13 },
      note: { marginTop: 12, fontSize: 11, color: C.muted, lineHeight: 1.6 }
    }
    function Icon(props) {
      const size = (props && props.size) || 16
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('path', { d: 'M7 3h7l4 4v14H7z' }),
        h('path', { d: 'M10 12l2 2 4-4' }))
    }
    function Badge(props) {
      return h('span', { style: S.pill(props.color, props.bg) }, props.text)
    }
    function Panel() {
      const [author, setAuthor] = React.useState('')
      const [data, setData] = React.useState(null)
      const [loading, setLoading] = React.useState(false)
      const [error, setError] = React.useState('')
      const [open, setOpen] = React.useState(null)
      const [copied, setCopied] = React.useState('')

      const run = async (value) => {
        const who = value === undefined ? author : value
        setLoading(true)
        setError('')
        try {
          const res = await fetch(API + '/audit?limit=350&author=' + encodeURIComponent(who))
          const body = await res.json()
          if (!body.ok) throw new Error(body.error || '检查失败')
          setData(body)
          setOpen(null)
        } catch (e) {
          setError(String((e && e.message) || e))
        }
        setLoading(false)
      }
      React.useEffect(() => { run('') }, [])
      const copy = async (text) => {
        try {
          await navigator.clipboard.writeText(text)
          setCopied(text)
          setTimeout(() => setCopied(''), 1200)
        } catch (e) {}
      }
      const pills = []
      if (data) {
        pills.push(h(Badge, { key: 'src', text: (data.source === 'live' ? '线上' : '本地') + ' v' + (data.catalog_version || '?'), color: C.muted, bg: '#f3f4f6' }))
        pills.push(h(Badge, { key: 'total', text: data.total + ' 张', color: C.muted, bg: '#f3f4f6' }))
        pills.push(h(Badge, { key: 'bad', text: data.summary.cards + ' 张有问题', color: C.warn, bg: '#fef3c7' }))
        if (data.summary.errors) pills.push(h(Badge, { key: 'e', text: data.summary.errors + ' error', color: '#991b1b', bg: '#fee2e2' }))
        if (data.summary.warnings) pills.push(h(Badge, { key: 'w', text: data.summary.warnings + ' warning', color: C.warn, bg: '#fef3c7' }))
      }
      return h('div', { style: S.page },
        h('h1', { style: S.h1 }, '卡牌文案检查'),
        h('p', { style: S.sub }, '点一下检查线上卡库，按简化规范给出问题和修正建议。error 是明确冲突；warning 需要人工确认。'),
        h('div', { style: S.bar },
          h('input', { style: S.input, value: author, placeholder: '作者，留空 = 全库', onChange: e => setAuthor(e.target.value), onKeyDown: e => { if (e.key === 'Enter') run() } }),
          h('button', { style: S.button(true), onClick: () => run(), disabled: loading }, loading ? '检查中…' : '检查'),
          h('button', { style: S.button(false), onClick: () => { setAuthor(''); run('') } }, '全库'),
          h('button', { style: S.button(false), onClick: () => { setAuthor('pinkiepieyeh'); run('pinkiepieyeh') } }, '只看我的')
        ),
        error ? h('div', { style: { color: '#991b1b', fontSize: 12, marginBottom: 10 } }, error) : null,
        h('div', { style: S.summary }, pills),
        data && data.cards.length === 0 ? h('div', { style: S.empty }, '没有发现问题，全部通过。') : null,
        data ? data.cards.map(card => h('div', { key: card.card_id, style: S.card },
          h('div', { style: S.head, onClick: () => setOpen(open === card.card_id ? null : card.card_id) },
            h('span', { style: S.name }, card.name),
            h('span', { style: S.meta }, card.author + ' · ' + card.kind + ' · ' + card.cost + '费'),
            card.errors ? h(Badge, { text: card.errors + ' error', color: '#991b1b', bg: '#fee2e2' }) : null,
            card.warnings ? h(Badge, { text: card.warnings + ' warn', color: C.warn, bg: '#fef3c7' }) : null,
            h('span', { style: { color: C.muted, fontSize: 11 } }, open === card.card_id ? '收起' : '展开')
          ),
          open === card.card_id ? h('div', { style: S.body },
            card.issues.map((issue, index) => h('div', { key: index, style: S.issue },
              h('div', { style: S.msg },
                h(Badge, { text: issue.level === 'error' ? 'error' : 'warn', color: issue.level === 'error' ? '#991b1b' : C.warn, bg: issue.level === 'error' ? '#fee2e2' : '#fef3c7' }),
                h('span', { style: { marginLeft: 6 } }, issue.message)
              ),
              issue.suggestion ? h('div', { style: { fontSize: 11, color: C.muted, marginTop: 3 } }, '建议：' + issue.suggestion) : null
            )),
            h('div', { style: { marginTop: 8, display: 'flex', gap: 8, alignItems: 'center' } },
              h('button', { style: S.button(false), onClick: () => copy(card.suggested_text) }, copied === card.suggested_text ? '已复制' : '复制建议文案'),
              h('span', { style: { fontSize: 11, color: C.muted } }, card.changed ? '已做安全格式化；语义问题仍要人工确认' : '当前文案没有可自动套用的格式改动')
            ),
            h('pre', { style: S.code }, card.suggested_text)
          ) : null
        )) : null,
        h('div', { style: S.note }, '检查基于线上 data/catalog.json（缓存 5 分钟）；warning 是启发式，别名、特殊写法和自定义词条可能误报。')
      )
    }
    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: PANEL_ID, order: 30, label: () => '文案检查'
        }, owner => h(Icon, { size: (owner && owner.size) || 16 })))
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main', key: PANEL_ID, locale: 'chao-card-style'
        }, Panel))
      }
    }
  }
})
