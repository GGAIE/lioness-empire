import type { characterEventProgress } from '../../../../packages/narrative-core/character-event-progress';

type Progress = ReturnType<typeof characterEventProgress>;
export function CharacterEvents({
  progress,
  freeReading = false,
}: {
  progress: Progress;
  freeReading?: boolean;
}) {
  const labels = { COMPLETE: '已完成', FAILED: '未達成', IN_PROGRESS: '尚未完成' };
  const category = { MAIN: '主線', RANDOM: '隨機', SUPPLEMENTAL: '補充紀錄' };
  return (
    <section className="event-progress" aria-label="重要角色事件完成度">
      <header className="event-progress-intro">
        <div>
          <span className="event-progress-eyebrow">CHARACTER RECORDS</span>
          <h3>四位重要角色的事件紀錄</h3>
          <p>
            {freeReading
              ? '自由閱讀的獨立進度，不會寫入正式存檔。'
              : '依這個存檔中已確認完成的劇情及隨機事件統計。'}
          </p>
        </div>
        <div className="event-progress-overall" role="status" aria-label="已完成事件合計">
          <strong data-testid="important-events-total">{progress.total}</strong>
          <span> 件已完成</span>
        </div>
      </header>
      <div className="event-character-grid">
        {progress.characters.map((c) => (
          <article className="event-character" key={c.key} data-character={c.key}>
            <div className="event-character-heading">
              <div className="event-character-monogram" aria-hidden="true">
                {c.letter}
              </div>
              <div>
                <h4>{c.name}</h4>
                <p>重要角色</p>
              </div>
              <div className="event-character-total">
                <strong data-testid={'event-total-' + c.key}>{c.total}</strong>
                <span>件完成</span>
              </div>
            </div>
            <dl className="event-character-stats">
              <div>
                <dt>主線事件</dt>
                <dd data-testid={'event-main-' + c.key}>{c.main}</dd>
              </div>
              <div>
                <dt>隨機成功</dt>
                <dd data-testid={'event-random-' + c.key}>{c.random}</dd>
              </div>
              <div>
                <dt>CLEAR</dt>
                <dd data-testid={'event-clear-' + c.key}>{c.clear}</dd>
              </div>
            </dl>
            {c.supplemental > 0 && (
              <p className="event-progress-pending">
                另有 {c.supplemental} 件已完成，尚待確認與既有事件的歸類。
              </p>
            )}
            {c.events.length > 0 ? (
              <details className="event-receipts">
                <summary>查看事件紀錄（{c.events.length}）</summary>
                <ul>
                  {c.events.map((e) => (
                    <li key={e.id} data-event-id={e.id} data-outcome={e.outcome}>
                      <div>
                        <b>{e.title}</b>
                        <small>
                          {e.chapter} · {category[e.category]}
                        </small>
                      </div>
                      <span className={'event-result event-result-' + e.outcome.toLowerCase()}>
                        {labels[e.outcome]}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            ) : (
              <p className="event-no-receipts">尚無可核實的事件完成紀錄。</p>
            )}
          </article>
        ))}
      </div>
      <p className="event-progress-note">
        完成數只計入已確定成功的獨立事件；跨章事件須完成才算一次。CLEAR
        為既有角色進度，不等於事件完成數。未確認的重複事件歸類不併入合計。
      </p>
    </section>
  );
}
