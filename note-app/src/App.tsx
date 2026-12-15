
import { useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import './App.css'


type Page = {
  id: number
  content: string
  background: 'white' | 'lined' | 'grid' | 'dot'
}

type Note = {
  id: number
  title: string
  type: 'normal' | 'image' | 'todo'
  favorite: boolean
  date: string
  pages: Page[]
  pageMode: 'vertical' | 'horizontal'
  folderId?: number | null
}

type Folder = {
  id: number
  name: string
}

type Theme = 'sky' | 'bluegray' | 'gray'

const themeNames: Record<Theme, string> = {
  sky: '하늘색',
  bluegray: '블루그레이',
  gray: '회색',
}

function App() {
  
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem('note-theme')
    return saved === 'sky' || saved === 'bluegray' || saved === 'gray'
      ? saved
      : 'sky'
  })


  const [notes, setNotes] = useState<Note[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('note-notes') || '[]')

      return saved.map((note: Partial<Note>) => ({
        ...note,
        pageMode:
          note.pageMode === 'horizontal' ? 'horizontal' : 'vertical',
        pages: Array.isArray(note.pages) && note.pages.length > 0
          ? note.pages
          : [{
              id: Date.now() + Math.random(),
              content: '',
             background: 'white',
            }],
     }))
    } catch {
      return []
    }
  })

  const [selectedNoteId, setSelectedNoteId] = useState<number | null>(null)
  const [activePageId, setActivePageId] = useState<number | null>(null)


  const [folders, setFolders] = useState<Folder[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('note-folders') || '[]')
    } catch {
      return []
   }
  })

  useEffect(() => {
    localStorage.setItem('note-theme', theme)
  }, [theme])

  useEffect(() => {
    localStorage.setItem('note-notes', JSON.stringify(notes))
  }, [notes])

  useEffect(() => {
    localStorage.setItem('note-folders', JSON.stringify(folders))
  }, [folders])

  const [search, setSearch] = useState('')
  const [activeMenu, setActiveMenu] = useState('홈')
  const [activeFolderId, setActiveFolderId] = useState<number | null>(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const [selectionMode, setSelectionMode] = useState(false)
  const [selectedNoteIds, setSelectedNoteIds] = useState<Set<number>>(() => new Set())
  const [actionMenuNoteId, setActionMenuNoteId] = useState<number | null>(null)
  const [moveTargetFolderId, setMoveTargetFolderId] = useState('')
  const longPressTimer = useRef<ReturnType<typeof window.setTimeout> | null>(null)
  const longPressTriggered = useRef(false)

  const clearLongPressTimer = () => {
    if (longPressTimer.current !== null) {
      window.clearTimeout(longPressTimer.current)
      longPressTimer.current = null
    }
  }

  const startNoteLongPress = (
    event: PointerEvent<HTMLButtonElement>,
    noteId: number,
  ) => {
    if (selectionMode || event.button !== 0) return

    clearLongPressTimer()
    longPressTriggered.current = false
    longPressTimer.current = window.setTimeout(() => {
      longPressTriggered.current = true
      setActionMenuNoteId(noteId)
    }, 550)
  }

  const toggleNoteSelection = (noteId: number) => {
    setSelectedNoteIds((previous) => {
      const next = new Set(previous)
      if (next.has(noteId)) next.delete(noteId)
      else next.add(noteId)
      return next
    })
  }

  const deleteNote = (noteId: number) => {
    const noteToDelete = notes.find((note) => note.id === noteId)
    if (!noteToDelete) return

    const confirmed = window.confirm(
      `‘${noteToDelete.title}’ 노트를 삭제할까요? 삭제하면 내용을 복구할 수 없습니다.`,
    )

    if (!confirmed) return

    setNotes((previous) => previous.filter((note) => note.id !== noteId))
    setSelectedNoteIds((previous) => {
      const next = new Set(previous)
      next.delete(noteId)
      return next
    })
    setActionMenuNoteId(null)
  }

  const deleteSelectedNotes = () => {
    if (selectedNoteIds.size === 0) return

    const confirmed = window.confirm(
      `선택한 노트 ${selectedNoteIds.size}개를 삭제할까요? 삭제하면 내용을 복구할 수 없습니다.`,
    )

    if (!confirmed) return

    setNotes((previous) => previous.filter((note) => !selectedNoteIds.has(note.id)))
    setSelectedNoteIds(new Set())
    setSelectionMode(false)
    setActionMenuNoteId(null)
  }

  const addNote = (type: Note['type'] = 'normal') => {
    const titles = {
      normal: '새 노트',
      image: '이미지 노트',
      todo: '할 일 목록',
    }

    const firstPage: Page = {
      id: Date.now() + Math.random(),
      content: '',
      background: 'white',
    }

    const note: Note = {
      id: Date.now(),
      title: titles[type],
      type,
      favorite: false,
      date: new Date().toLocaleDateString('ko-KR'),
      pages: [firstPage],
      pageMode: 'vertical',
    }

    setNotes((previous) => [note, ...previous])
    setSelectedNoteId(note.id)
    setActivePageId(firstPage.id)
  }


  const selectedNote = notes.find(
    (note) => note.id === selectedNoteId,
  )

  const updateNote = (updatedNote: Note) => {
   setNotes((previous) =>
      previous.map((note) =>
        note.id === updatedNote.id ? updatedNote : note,
      ),
    )
  }

  const addPage = () => {
   if (!selectedNote) return

    const newPage: Page = {
      id: Date.now() + Math.random(),
      content: '',
      background: 'white',
   }

    updateNote({
     ...selectedNote,
     pages: [...selectedNote.pages, newPage],
    })

    setActivePageId(newPage.id)
  }

  const moveNotesToFolder = (noteIds: number[], folderId: number | null) => {
    setNotes((previous) => previous.map((note) =>
      noteIds.includes(note.id) ? { ...note, folderId } : note,
    ))
    setSelectedNoteIds(new Set())
    setSelectionMode(false)
    setActionMenuNoteId(null)
    setMoveTargetFolderId('')
  }

  const removeNotesFromFolder = (noteIds: number[]) => {
    moveNotesToFolder(noteIds, null)
  }


  const addFolder = () => {
    const name = window.prompt('새 폴더의 이름을 입력해 주세요.')

    if (!name?.trim()) return

    setFolders((previous) => [
      ...previous,
      { id: Date.now(), name: name.trim() },
    ])
  }

  const toggleFavorite = (id: number) => {
    setNotes((previous) =>
      previous.map((note) =>
        note.id === id
          ? { ...note, favorite: !note.favorite }
          : note,
      ),
    )
  }

  const filteredNotes = useMemo(() => {
    let result = notes.filter((note) =>
      note.title.toLowerCase().includes(search.toLowerCase()),
    )

    if (activeMenu === '즐겨찾기') {
      result = result.filter((note) => note.favorite)
    }

    if (activeMenu === '최근 노트') {
      result = [...result].sort((a, b) => b.id - a.id)
    }

    if (activeFolderId !== null) {
      result = result.filter((note) => note.folderId === activeFolderId)
    } else if (activeMenu === '폴더') {
      result = result.filter((note) => note.folderId == null)
    }

    return result
  }, [notes, search, activeMenu, activeFolderId])

  const toggleSelectAllVisibleNotes = () => {
    const allVisibleSelected =
      filteredNotes.length > 0 && filteredNotes.every((note) => selectedNoteIds.has(note.id))

    setSelectedNoteIds((previous) => {
      const next = new Set(previous)
      filteredNotes.forEach((note) => {
        if (allVisibleSelected) next.delete(note.id)
        else next.add(note.id)
      })
      return next
    })
  }

  if (selectedNote) {
    return (
      <NoteEditor
        note={selectedNote}
        activePageId={activePageId}
        onBack={() => {
          setSelectedNoteId(null)
          setActivePageId(null)
        }}
        onUpdate={updateNote}
        onAddPage={addPage}
        onSelectPage={setActivePageId}
      />
    )
  }

  return (
    <div
      className={`app theme-${theme}`}
      onClick={(event) => {
        if (actionMenuNoteId !== null && !(event.target as HTMLElement).closest('.note-action-menu')) {
          setActionMenuNoteId(null)
        }
      }}
    >
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">✎</div>
          <span>My Notes</span>
        </div>

        <nav className="side-nav">
          {[
            { name: '홈', icon: '⌂' },
            { name: '즐겨찾기', icon: '☆' },
            { name: '최근 노트', icon: '◷' },
              { name: '폴더', icon: '▰' },
              { name: '설정', icon: '⚙' },
          ].map((item) => (
            <button
              key={item.name}
              className={`nav-button ${activeMenu === item.name ? 'selected' : ''}`}
              onClick={() => {
                setActiveMenu(item.name)
                setActiveFolderId(null)
                setSelectionMode(false)
                setSelectedNoteIds(new Set())
              }}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.name}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <span className="sidebar-bottom-icon">✧</span>
          <span>나만의 기록 공간</span>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="search-box">
            <span className="search-icon">⌕</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="노트를 검색해보세요..."
              aria-label="노트 검색"
            />
          </div>

          <div className="topbar-actions">
            <button className="icon-button" aria-label="알림">♧</button>
            <button
              className="profile-button"
              aria-label="프로필 보기"
              aria-expanded={profileOpen}
              onClick={() => setProfileOpen((open) => !open)}
            >
              <img src="/mongle-profile.png" alt="나무 아래 모여 있는 캐릭터 그림" />
            </button>
          </div>
        </header>

        {profileOpen && (
          <section className="profile-popover" aria-label="사용자 프로필">
            <button className="profile-close" onClick={() => setProfileOpen(false)} aria-label="프로필 닫기">×</button>
            <img className="profile-avatar-large" src="/mongle-profile.png" alt="나무 아래 모여 있는 캐릭터 그림" />
            <div className="profile-details">
              <h2>몽글</h2>
              <p className="profile-handle">@mongle.day</p>
              <p className="profile-bio">작은 생각을 차곡차곡 모으는 중 ☁️</p>
              <div className="profile-stats">
                <span><strong>{notes.length}</strong> 노트</span>
                <span><strong>{folders.length}</strong> 폴더</span>
                <span><strong>{notes.filter((note) => note.favorite).length}</strong> 즐겨찾기</span>
              </div>
            </div>
          </section>
        )}

        {activeMenu === '설정' ? (
          <section className="settings-section">
            <h1>설정</h1>
            <p>원하는 테마를 선택해 보세요.</p>
            <ThemeChoices theme={theme} setTheme={setTheme} />
          </section>
        ) : (
          <>
            {activeMenu === '폴더' && (
              <section className="folder-browser">
                <div className="folder-browser-heading">
                  {activeFolderId !== null && (
                    <button className="folder-back-button" onClick={() => setActiveFolderId(null)}>
                      ← 폴더 목록
                    </button>
                  )}
                  <h1>{activeFolderId === null ? '폴더' : folders.find((folder) => folder.id === activeFolderId)?.name ?? '폴더'}</h1>
                  {activeFolderId === null && (
                    <button className="selection-action-button" onClick={addFolder}>＋ 새 폴더</button>
                  )}
                </div>
                {activeFolderId === null && (
                  <div className="folder-grid">
                    {folders.map((folder) => (
                      <button
                        className="folder-card"
                        key={folder.id}
                        onClick={() => {
                          setActiveFolderId(folder.id)
                          setSelectionMode(false)
                          setSelectedNoteIds(new Set())
                        }}
                      >
                        <span className="folder-card-icon">▰</span>
                        <strong>{folder.name}</strong>
                        <span>{notes.filter((note) => note.folderId === folder.id).length}개 노트</span>
                      </button>
                    ))}
                    {folders.length === 0 && <p className="empty-message">아직 폴더가 없어요. 새 폴더를 만들어 보세요.</p>}
                  </div>
                )}
              </section>
            )}

            {activeMenu !== '폴더' && <section className="quick-section">
              <div className="section-title">
                <span className="title-icon">ϟ</span>
                <h2>빠른 작업</h2>
              </div>

              <div className="quick-grid">
                <button className="quick-card" onClick={() => addNote('normal')}>
                  <span className="quick-icon">▤＋</span>
                  <span className="quick-name">새 노트</span>
                  <span className="quick-subtitle">(빈 노트)</span>
                </button>

                <button className="quick-card" onClick={addFolder}>
                  <span className="quick-icon">▱</span>
                  <span className="quick-name">새 폴더</span>
                </button>

                <button className="quick-card" onClick={() => addNote('image')}>
                  <span className="quick-icon">▧</span>
                  <span className="quick-name">이미지 노트</span>
                </button>

                <button className="quick-card" onClick={() => addNote('todo')}>
                  <span className="quick-icon">☑</span>
                  <span className="quick-name">할 일 목록</span>
                </button>
              </div>
            </section>}

            <section className="notes-section">
              <div className="section-heading">
                <div className="section-title">
                  <span className="title-icon">▱</span>
                  <h2>{activeMenu === '폴더' && activeFolderId === null
                    ? '폴더에 넣지 않은 노트'
                    : activeFolderId !== null
                    ? folders.find((folder) => folder.id === activeFolderId)?.name ?? '폴더'
                    : activeMenu === '즐겨찾기' ? '즐겨찾기' : activeMenu === '최근 노트' ? '최근 노트' : '내 노트'}</h2>
                </div>
                {selectionMode ? (
                  <div className="note-selection-actions">
                    <span className="selected-note-count">{selectedNoteIds.size}개 선택됨</span>
                    <button className="selection-action-button" onClick={toggleSelectAllVisibleNotes}>
                      {filteredNotes.length > 0 && filteredNotes.every((note) => selectedNoteIds.has(note.id))
                        ? '전체 해제'
                        : '전체 선택'}
                    </button>
                    {folders.length > 0 && (
                      <div className="move-notes-control">
                        <select
                          aria-label="이동할 폴더"
                          value={moveTargetFolderId}
                          onChange={(event) => setMoveTargetFolderId(event.target.value)}
                        >
                          <option value="">폴더 선택</option>
                          {folders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}
                        </select>
                        <button
                          className="selection-action-button"
                          disabled={selectedNoteIds.size === 0 || !moveTargetFolderId}
                          onClick={() => moveNotesToFolder([...selectedNoteIds], Number(moveTargetFolderId))}
                        >폴더로 이동</button>
                      </div>
                    )}
                    {activeMenu === '폴더' && activeFolderId !== null && selectedNoteIds.size > 0 && (
                      <button
                        className="selection-action-button"
                        onClick={() => removeNotesFromFolder([...selectedNoteIds])}
                      >폴더에서 꺼내기</button>
                    )}
                    <button
                      className="selection-action-button selection-delete-button"
                      onClick={deleteSelectedNotes}
                      disabled={selectedNoteIds.size === 0}
                    >
                      선택 삭제
                    </button>
                    <button
                      className="selection-action-button"
                      onClick={() => {
                        setSelectionMode(false)
                        setSelectedNoteIds(new Set())
                      }}
                    >
                      취소
                    </button>
                  </div>
                ) : (
                  <div className="note-selection-actions">
                    <span className="note-count">{filteredNotes.length}개의 노트</span>
                    <button
                      className="selection-action-button"
                      onClick={() => {
                        setSelectionMode(true)
                        setSelectedNoteIds(new Set())
                        setActionMenuNoteId(null)
                      }}
                    >
                      선택
                    </button>
                  </div>
                )}
              </div>

              <div className="notes-grid">
                {filteredNotes.map((note) => (
                  <article
                    className={`note-card ${selectedNoteIds.has(note.id) ? 'note-card-selected' : ''}`}
                    key={note.id}
                  >
                    <button
                      className="note-preview"
                      aria-pressed={selectionMode ? selectedNoteIds.has(note.id) : undefined}
                      onPointerDown={(event) => startNoteLongPress(event, note.id)}
                      onPointerUp={clearLongPressTimer}
                      onPointerLeave={clearLongPressTimer}
                      onPointerCancel={clearLongPressTimer}
                      onContextMenu={(event) => event.preventDefault()}
                      onClick={(event) => {
                        clearLongPressTimer()
                        if (longPressTriggered.current) {
                          longPressTriggered.current = false
                          event.stopPropagation()
                          return
                        }
                        if (selectionMode) {
                          toggleNoteSelection(note.id)
                          return
                        }
                        setActionMenuNoteId(null)
                        setSelectedNoteId(note.id)
                        setActivePageId(note.pages[0]?.id ?? null)
                      }}
                    >
                      {note.type === 'todo' ? (
                        <div className="todo-preview">
                          <strong>{note.title}</strong>
                          <span>□ 해야 할 일</span>
                          <span>□ 완료한 일</span>
                          <span>□ 계획 세우기</span>
                        </div>
                      ) : note.type === 'image' ? (
                        <div className="image-preview">▧</div>
                      ) : (
                        <div className="paper-preview">
                          <span className="paper-line" />
                          <span className="paper-line" />
                          <span className="paper-line" />
                          <span className="paper-line" />
                        </div>
                      )}
                    </button>

                    <div className="note-card-info">
                      <div>
                        <h3>{note.title}</h3>
                        <p>{note.date}</p>
                      </div>
                      <button
                        className={`favorite-button ${note.favorite ? 'is-favorite' : ''}`}
                        onClick={(event) => {
                          event.stopPropagation()
                          toggleFavorite(note.id)
                        }}
                        aria-label="즐겨찾기 전환"
                        aria-pressed={note.favorite}
                      >
                        {note.favorite ? '★' : '☆'}
                      </button>
                    </div>
                    {selectionMode && (
                      <span className="note-selection-indicator" aria-hidden="true">
                        {selectedNoteIds.has(note.id) ? '✓' : ''}
                      </span>
                    )}
                    {actionMenuNoteId === note.id && !selectionMode && (
                      <div
                        className="note-action-menu"
                        role="group"
                        aria-label={`${note.title} 작업`}
                        onClick={(event) => event.stopPropagation()}
                      >
                        <strong>노트 작업</strong>
                        {folders.length > 0 && (
                          <div className="single-note-move">
                            <select
                              aria-label="이동할 폴더"
                              value={moveTargetFolderId}
                              onChange={(event) => setMoveTargetFolderId(event.target.value)}
                            >
                              <option value="">폴더 선택</option>
                              {folders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}
                            </select>
                            <button
                              disabled={!moveTargetFolderId}
                              onClick={() => moveNotesToFolder([note.id], Number(moveTargetFolderId))}
                            >폴더로 이동</button>
                          </div>
                        )}
                        {activeMenu === '폴더' && activeFolderId !== null && note.folderId === activeFolderId && (
                          <button onClick={() => removeNotesFromFolder([note.id])}>폴더에서 꺼내기</button>
                        )}
                        <button
                          className="note-action-delete"
                          onClick={() => deleteNote(note.id)}
                        >
                          삭제
                        </button>
                      </div>
                    )}
                  </article>
                ))}

                <button className="add-note-card" onClick={() => addNote('normal')}>
                  <span>＋</span>
                  <strong>새 노트</strong>
                </button>
              </div>

              {filteredNotes.length === 0 && (
                <p className="empty-message">
                  {search ? '검색 결과가 없어요.' : '아직 노트가 없어요. 새 노트를 만들어 보세요.'}
                </p>
              )}
            </section>

          </>
        )}
      </main>
    </div>
  )
}

function NoteEditor({
  note,
  activePageId,
  onBack,
  onUpdate,
  onAddPage,
  onSelectPage,
}: {
  note: Note
  activePageId: number | null
  onBack: () => void
  onUpdate: (note: Note) => void
  onAddPage: () => void
  onSelectPage: (id: number) => void
}) {
  const page = note.pages.find((item) => item.id === activePageId)
    ?? note.pages[0]
  const pagesContainerRef = useRef<HTMLDivElement>(null)
  const activePageIndex = note.pages.findIndex(
    (item) => item.id === activePageId,
  )
  const swipeStart = useRef<{ x: number; y: number } | null>(null)
  const pageHintAnchor = useRef<{ x: number; y: number } | null>(null)
  const [pageCreationHint, setPageCreationHint] = useState<'horizontal' | 'vertical' | null>(null)
  const createPageSwipeThreshold = 145
  const handlePageSwipeMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = swipeStart.current
    const container = pagesContainerRef.current
    if (!start || !container) return

    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (note.pageMode === 'horizontal') {
      const onLastPage = activePageIndex >= note.pages.length - 1
      if (onLastPage && dx < -32) {
        setPageCreationHint('horizontal')
        if (!pageHintAnchor.current) {
          pageHintAnchor.current = { x: event.clientX, y: event.clientY }
        } else if (pageHintAnchor.current.x - event.clientX > 70) {
          swipeStart.current = null
          pageHintAnchor.current = null
          setPageCreationHint(null)
          onAddPage()
        }
      }
      return
    }

    const reachedEnd = container.scrollTop + container.clientHeight >= container.scrollHeight - 24
    if (reachedEnd && dy < -32) {
      setPageCreationHint('vertical')
      if (!pageHintAnchor.current) {
        pageHintAnchor.current = { x: event.clientX, y: event.clientY }
      } else if (pageHintAnchor.current.y - event.clientY > 70) {
        swipeStart.current = null
        pageHintAnchor.current = null
        setPageCreationHint(null)
        onAddPage()
      }
    }
  }
  const finishPageSwipe = (event: PointerEvent<HTMLDivElement>) => {
    const start = swipeStart.current
    const container = pagesContainerRef.current
    swipeStart.current = null
    const hintAnchor = pageHintAnchor.current
    pageHintAnchor.current = null
    setPageCreationHint(null)

    if (!start || !container || (event.pointerType !== 'touch' && event.pointerType !== 'pen')) return
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y

    if (note.pageMode === 'horizontal') {
      if (
        activePageIndex >= note.pages.length - 1 &&
        dx < -createPageSwipeThreshold &&
        hintAnchor && hintAnchor.x - event.clientX > 70
      ) {
        onAddPage()
      } else if (Math.abs(dx) > 55) {
        const nextIndex = Math.min(
          note.pages.length - 1,
          Math.max(0, activePageIndex + (dx < 0 ? 1 : -1)),
        )
        const nextPage = note.pages[nextIndex]
        if (nextPage) onSelectPage(nextPage.id)
      }
      return
    }

    const reachedEnd = container.scrollTop + container.clientHeight >= container.scrollHeight - 24
    if (
      reachedEnd &&
      dy < -createPageSwipeThreshold &&
      hintAnchor && hintAnchor.y - event.clientY > 70
    ) onAddPage()
  }

  useEffect(() => {
    const container = pagesContainerRef.current
    if (!container) return
    if (activePageIndex < 0) return

    const frame = window.requestAnimationFrame(() => {
      if (note.pageMode === 'horizontal') {
        container.scrollTo({
          left: activePageIndex * container.clientWidth,
          top: 0,
          behavior: 'auto',
        })
        return
      }

      const pageElement = container.children.item(activePageIndex) as HTMLElement | null
      if (pageElement) {
        container.scrollTo({
          left: 0,
          top: pageElement.offsetTop - container.offsetTop,
          behavior: 'auto',
        })
      }
    })

    return () => window.cancelAnimationFrame(frame)
  }, [note.id, note.pageMode, activePageIndex])

  const updatePage = (pageId: number, changes: Partial<Page>) => {
    onUpdate({
      ...note,
      pages: note.pages.map((item) =>
        item.id === pageId ? { ...item, ...changes } : item,
      ),
    })
  }

  return (
    <div className="editor-screen">
      <header className="editor-toolbar">
        <button className="editor-back" onClick={onBack}>
          ← 홈
        </button>

        <input
          className="editor-title"
          value={note.title}
          onChange={(event) =>
            onUpdate({ ...note, title: event.target.value })
          }
          aria-label="노트 제목"
        />

        <span className="save-status">자동 저장</span>

      </header>

      <div className="editor-controls">
        <span>페이지 배경</span>

        <select
          value={page.background}
          onChange={(event) =>
            updatePage(page.id, {
              background: event.target.value as Page['background'],
            })
          }
        >
          <option value="white">흰 종이</option>
          <option value="lined">줄 노트</option>
          <option value="grid">모눈</option>
          <option value="dot">도트</option>
        </select>

        <span>페이지 표시</span>

        <select
          value={note.pageMode}
          onChange={(event) =>
            onUpdate({
              ...note,
              pageMode: event.target.value as Note['pageMode'],
            })
          }
        >
          <option value="vertical">세로 스크롤</option>
          <option value="horizontal">가로 넘김</option>
        </select>

        <button className="editor-add-page" onClick={onAddPage}>
          ＋ 페이지 추가
        </button>
      </div>

      <div
        ref={pagesContainerRef}
        className={`editor-pages ${note.pageMode}-pages`}
        onPointerDown={(event) => {
          if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return
          swipeStart.current = { x: event.clientX, y: event.clientY }
          pageHintAnchor.current = null
          setPageCreationHint(null)
        }}
        onPointerMove={handlePageSwipeMove}
        onPointerUp={finishPageSwipe}
        onPointerCancel={() => {
          swipeStart.current = null
          pageHintAnchor.current = null
          setPageCreationHint(null)
        }}
        onScroll={(event) => {
          if (note.pageMode === 'horizontal') {
            const width = event.currentTarget.clientWidth

            if (width > 0) {
              const index = Math.round(
                event.currentTarget.scrollLeft / width,
              )

              const currentPage = note.pages[index]

              if (currentPage && currentPage.id !== activePageId) {
                onSelectPage(currentPage.id)
              }
            }
          }
        }}
      >
        {note.pages.map((item) => (
          <div className="paper-area editor-page" key={item.id}>
            <div className={`writing-paper paper-${item.background}`}>
              <textarea
                className="paper-text"
                value={item.content}
                onFocus={() => onSelectPage(item.id)}
                onChange={(event) =>
                  updatePage(item.id, {
                    content: event.target.value,
                  })
                }
                placeholder="여기에 내용을 입력해 보세요..."
                aria-label="노트 내용"
              />
            </div>
          </div>
        ))}
        {pageCreationHint && (
          <div className={`page-creation-hint ${pageCreationHint}`} role="status" aria-live="polite">
            {pageCreationHint === 'horizontal' ? '← 더 밀면 새 페이지' : '↑ 더 밀면 새 페이지'}
          </div>
        )}
      </div>
    </div>
  )
}

function ThemeChoices({
  theme,
  setTheme,
}: {
  theme: Theme
  setTheme: (theme: Theme) => void
}) {
  const themes: { id: Theme; description: string }[] = [
    { id: 'sky', description: '맑고 청량한 분위기' },
    { id: 'bluegray', description: '차분하고 세련된 분위기' },
    { id: 'gray', description: '깔끔하고 단정한 분위기' },
  ]

  return (
    <div className="theme-grid">
      {themes.map((item) => (
        <button
          key={item.id}
          className={`theme-card theme-card-${item.id} ${theme === item.id ? 'theme-selected' : ''}`}
          onClick={() => setTheme(item.id)}
        >
          <div className="theme-thumbnail">
            <div className="mini-sidebar" />
            <div className="mini-content">
              <div className="mini-search" />
              <div className="mini-actions">
                <span /><span /><span /><span />
              </div>
              <div className="mini-notes">
                <span /><span /><span />
              </div>
            </div>
          </div>
          <div className="theme-card-text">
            <strong>{themeNames[item.id]}</strong>
            <span>{item.description}</span>
          </div>
          {theme === item.id && <span className="theme-check">✓</span>}
        </button>
      ))}
    </div>
  )
}

export default App
