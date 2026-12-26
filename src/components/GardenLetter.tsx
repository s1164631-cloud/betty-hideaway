import { useEffect, useState } from 'react'

type Props = {
  onOpenSeal: () => void
  onEnterGarden: () => void
}

const LETTER_PARAS = [
  '當你讀到這封信的時候，外婆應該已經去另一個地方旅行啦！我為你留了一份最特別的禮物——就是你眼前這片小花園。',
  '幾年前，外婆偶然遇見了這個地方，一眼就愛上了這裡的陽光和微風。這些年來，我每天最開心的事情，就是拿著小水壺，看著那些不知名的小花一朵朵地開、一陣陣地香。它們有的嬌小、有的頑皮，不用管它們叫什麼名字，只要有陽光，它們就會努力地朝著你笑。',
  '喔，對了，這裡還有一個不可或缺的小主人——那就是外婆收養的貓貓，Betty。她可是個很有自己想法的小傢伙！她這輩子只有兩件大事最重要：第一件是在灑滿太陽的草地上呼呼大睡，第二件就是挺著小胸膛去探索花園的每一個角落。如果你發現哪叢花朵被壓扁了一塊，不用懷疑，那一定是 Betty 的“秘密基地”。以後，這個小管家就交給你囉，記得偶爾給她撓撓下巴。',
  '外婆這輩子所有的熱愛、平靜與快樂，都一點一滴地種進這片泥土裡了。每一朵小花、每一陣穿過樹葉的風，甚至 Betty 懶洋洋的呼嚕聲，都是外婆留給你的擁抱。',
  '你可以隨意地探索、隨意地發呆、隨意地種下你喜歡的新花草，或是乾脆學著 Betty 的樣子，在午後的陽光裡舒服地睡上一覺。',
  '累了就來這裡坐坐，外婆一直都在這片陽光裡陪著你呢。',
]

export function GardenLetter({ onOpenSeal, onEnterGarden }: Props) {
  const [phase, setPhase] = useState<'sealed' | 'opening' | 'open'>('sealed')
  const [page, setPage] = useState<1 | 2>(1)

  useEffect(() => {
    if (phase !== 'opening') return
    const timer = window.setTimeout(() => setPhase('open'), 1100)
    return () => window.clearTimeout(timer)
  }, [phase])

  const openSeal = () => {
    if (phase !== 'sealed') return
    onOpenSeal()
    setPhase('opening')
  }

  return (
    <div className={`letter-scene is-${phase}`}>
      <div className="letter-sky" />
      <p className="letter-kicker">外婆留給你的信</p>

      {phase !== 'open' && (
        <div className="envelope-wrap">
          <div className="envelope" aria-hidden={phase !== 'sealed'}>
            <div className="envelope-back" />
            <div className="envelope-letter-peek" />
            <div className="envelope-flap" />
            <div className="envelope-front" />
            <button
              type="button"
              className="envelope-seal"
              onClick={openSeal}
              aria-label="點擊信封上的戳，展開外婆的信"
            >
              <span>印</span>
            </button>
          </div>
          <p className="letter-hint">
            {phase === 'sealed' ? '點一下信封上的戳' : '信正在展開…'}
          </p>
        </div>
      )}

      {phase === 'open' && (
        <div className="letter-stack">
          <div className="letter-sheet-back" aria-hidden="true" />
          <article className="letter-paper" aria-label={`外婆的信，第 ${page} 張`}>
            {page === 1 ? (
              <>
                <p className="letter-dear">我親愛的寶貝：</p>
                {LETTER_PARAS.slice(0, 2).map((para) => (
                  <p key={para.slice(0, 12)}>{para}</p>
                ))}
              </>
            ) : (
              <>
                {LETTER_PARAS.slice(2).map((para) => (
                  <p key={para.slice(0, 12)}>{para}</p>
                ))}
                <p className="letter-sign">
                  永遠愛你的，
                  <br />
                  外婆
                </p>
              </>
            )}
            <div className="letter-pager">
              {page === 2 && (
                <button
                  type="button"
                  className="ghost-btn"
                  onClick={() => setPage(1)}
                >
                  上一張
                </button>
              )}
              {page === 1 ? (
                <button
                  type="button"
                  className="solid-btn"
                  onClick={() => setPage(2)}
                >
                  下一張
                </button>
              ) : (
                <button
                  type="button"
                  className="solid-btn letter-enter"
                  onClick={onEnterGarden}
                >
                  走進花園
                </button>
              )}
            </div>
            <p className="letter-page-num">{page} / 2</p>
          </article>
        </div>
      )}
    </div>
  )
}
