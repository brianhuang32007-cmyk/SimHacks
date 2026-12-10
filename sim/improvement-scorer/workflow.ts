// @sim-sdk 1
import { codeFile, fn, loop, response, t, table, trigger, workflow } from '@sim/workflow-sdk'

export default workflow(
  'Frontpage Improvement Scorer',
  {
    description:
      'Measures whether the fleet is improving: scores each run from its cards and writes fp_scores. No AI model.',
  },
  () => {
    const start = trigger.start('Start', { inputFormat: {} })
    const daily = trigger.schedule('Daily 7:30', { dailyTime: '07:30', timezone: 'UTC' })
    const runs = table.queryRows('Query Runs', { tableId: table('fp_runs'), limit: 500 })
    start.to(runs)
    daily.to(runs)
    const cards = table.queryRows('Query Cards', { tableId: table('fp_cards'), limit: 1000 })
    runs.to(cards)
    const rules = table.queryRows('Query Rules', { tableId: table('fp_rules'), limit: 500 })
    cards.to(rules)
    const score = fn('Score runs', { code: codeFile('./functions/score-runs.js') })
    rules.to(score)
    const saveScores = loop.forEach('Save scores', { collection: score.result.scores }, (p) => {
      const save = table.insertRow('Save score', {
        tableId: table('fp_scores'),
        data: {
          scored_at: t`${p.currentItem.scored_at}`,
          run_id: t`${p.currentItem.run_id}`,
          case_id: t`${p.currentItem.case_id}`,
          started_at: t`${p.currentItem.started_at}`,
          docs_total: p.currentItem.docs_total,
          cards: p.currentItem.cards,
          needs_review_rate: p.currentItem.needs_review_rate,
          failed_check_rate: p.currentItem.failed_check_rate,
          repaired: p.currentItem.repaired,
          lessons_loaded: p.currentItem.lessons_loaded,
          lessons_applied: p.currentItem.lessons_applied,
          cards_decided: p.currentItem.cards_decided,
          accepted_unchanged_rate: p.currentItem.accepted_unchanged_rate,
          edited_rate: p.currentItem.edited_rate,
          rejected_rate: p.currentItem.rejected_rate,
          note: t`${p.currentItem.note}`,
        },
      })
      p.to(save)
    })
    score.to(saveScores)
    const done = response('Respond', {
      body: {
        runs_scored: score.result.runs_scored,
        trend: t`${score.result.trend}`,
        verdict: t`${score.result.verdict}`,
      },
    })
    saveScores.to(done)
    const failRuns = response('Respond Runs Failed', {
      body: { ok: false, failed_step: 'Query Runs', error: runs.error },
      status: 500,
    })
    runs.onError(failRuns)
    const failCards = response('Respond Cards Failed', {
      body: { ok: false, failed_step: 'Query Cards', error: cards.error },
      status: 500,
    })
    cards.onError(failCards)
    const failRules = response('Respond Rules Failed', {
      body: { ok: false, failed_step: 'Query Rules', error: rules.error },
      status: 500,
    })
    rules.onError(failRules)
    const failScore = response('Respond Score Failed', {
      body: { ok: false, failed_step: 'Score runs', error: score.errorMessage },
      status: 500,
    })
    score.onError(failScore)
  }
)
