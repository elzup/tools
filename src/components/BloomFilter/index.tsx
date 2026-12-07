import { Button, Slider, TextField, Typography } from '@mui/material'
import { useMemo, useState } from 'react'
import styled from 'styled-components'
import {
  type BloomFilter,
  buildFilter,
  countSetBits,
  estimatedFalsePositiveRate,
  has,
  optimalParams,
  positions,
} from '../../lib/bloom-filter'
import { Box } from '../common/mui'
import BitGrid from './BitGrid'

const PRESET_WORDS = [
  'TypeScript',
  'JavaScript',
  'Rust',
  'Go',
  'Python',
  'Ruby',
  'Java',
  'Kotlin',
  'Swift',
  'Haskell',
  'OCaml',
  'Elixir',
  'Erlang',
  'Scala',
  'Clojure',
  'Lua',
  'Perl',
  'PHP',
  'Julia',
  'Fortran',
  'COBOL',
  'Pascal',
  'Ada',
  'Lisp',
  'Prolog',
  'Scheme',
  'Zig',
  'Nim',
  'Crystal',
  'Dart',
]

const parseWords = (text: string): string[] => [
  ...new Set(
    text
      .split(/\s+/)
      .map((w) => w.trim())
      .filter((w) => w.length > 0)
  ),
]

const SYLLABLES = [
  'ka',
  'ki',
  'ku',
  'ke',
  'ko',
  'sa',
  'shi',
  'su',
  'se',
  'so',
  'ta',
  'chi',
  'tsu',
  'te',
  'to',
  'na',
  'ni',
  'nu',
  'ne',
  'no',
  'ma',
  'mi',
  'mu',
  'me',
  'mo',
]

const randomWord = (): string => {
  const length = 2 + Math.floor(Math.random() * 3)
  return Array.from(
    { length },
    () => SYLLABLES[Math.floor(Math.random() * SYLLABLES.length)]
  ).join('')
}

type Trial = {
  word: string
  /** フィルターの判定結果 */
  filtered: boolean
  /** 実際に登録されているか */
  actual: boolean
}

const TRIAL_LIMIT = 200
const TRIAL_DISPLAY = 8

const formatPercent = (value: number): string => `${(value * 100).toFixed(2)}%`

const BloomFilterTool = () => {
  const [registeredText, setRegisteredText] = useState(PRESET_WORDS.join('\n'))
  const [expectedItems, setExpectedItems] = useState(100)
  const [targetPercent, setTargetPercent] = useState(5)
  const [query, setQuery] = useState('')
  const [trials, setTrials] = useState<Trial[]>([])

  const words = useMemo(() => parseWords(registeredText), [registeredText])
  const wordSet = useMemo(() => new Set(words), [words])
  const { size, hashCount } = useMemo(
    () => optimalParams(expectedItems, targetPercent / 100),
    [expectedItems, targetPercent]
  )
  const filter: BloomFilter = useMemo(
    () => buildFilter(words, size, hashCount),
    [words, size, hashCount]
  )
  const setBits = useMemo(() => countSetBits(filter), [filter])
  const estimatedRate = estimatedFalsePositiveRate(filter, setBits)

  const normalizedQuery = query.trim()
  const queryPositions = normalizedQuery
    ? positions(normalizedQuery, filter.size, filter.hashCount)
    : []
  const queryHit = normalizedQuery !== '' && has(filter, normalizedQuery)
  const queryActual = normalizedQuery !== '' && wordSet.has(normalizedQuery)

  const runTrial = () => {
    const word = randomWord()
    const trial: Trial = {
      word,
      filtered: has(filter, word),
      actual: wordSet.has(word),
    }
    setTrials((prev) => [trial, ...prev].slice(0, TRIAL_LIMIT))
  }

  const falsePositives = trials.filter((t) => t.filtered && !t.actual).length

  return (
    <Box>
      <Typography variant="body1" mt={1}>
        ブルームフィルターは「ある /
        ない」をビット配列とハッシュだけで高速に判定する確率的なデータ構造です。
        「ない」と出たら必ず未登録ですが、「ある」と出ても実は未登録のことがあります
        (偽陽性)。 登録した単語は保存されず、ビットだけが残ります。
      </Typography>

      <Section>
        <Typography variant="h6">1. 単語を登録</Typography>
        <TextField
          multiline
          fullWidth
          rows={6}
          value={registeredText}
          onChange={(e) => setRegisteredText(e.target.value)}
          placeholder="空白・改行区切りで単語を入力"
        />
        <Box display="flex" alignItems="center" gap={2} mt={1}>
          <Typography>登録単語数: {words.length}</Typography>
          <Button
            variant="outlined"
            size="small"
            onClick={() => setRegisteredText(PRESET_WORDS.join('\n'))}
          >
            プリセット (プログラミング言語) を読み込む
          </Button>
          <Button
            variant="outlined"
            size="small"
            onClick={() => setRegisteredText('')}
          >
            クリア
          </Button>
        </Box>
      </Section>

      <Section>
        <Typography variant="h6">2. フィルターのパラメータ</Typography>
        <SliderRow>
          <Typography width={220}>
            登録する単語数の見込み: {expectedItems}
          </Typography>
          <Slider
            value={expectedItems}
            min={10}
            max={2000}
            step={10}
            onChange={(_, v) => setExpectedItems(v as number)}
          />
        </SliderRow>
        <SliderRow>
          <Typography width={220}>目標の偽陽性率: {targetPercent}%</Typography>
          <Slider
            value={targetPercent}
            min={0.1}
            max={30}
            step={0.1}
            onChange={(_, v) => setTargetPercent(v as number)}
          />
        </SliderRow>
        <Typography>
          → ビット数 m = {size.toLocaleString()} ({(size / 8).toFixed(0)}{' '}
          バイト), ハッシュ数 k = {hashCount}
        </Typography>
        <StatsTable>
          <tbody>
            <tr>
              <th>立っているビット</th>
              <td>
                {setBits.toLocaleString()} / {size.toLocaleString()} (
                {formatPercent(setBits / size)})
              </td>
            </tr>
            <tr>
              <th>推定偽陽性率 (実測の充填率から)</th>
              <td>{formatPercent(estimatedRate)}</td>
            </tr>
          </tbody>
        </StatsTable>
      </Section>

      <Section>
        <Typography variant="h6">3. 単語を判定</Typography>
        <TextField
          fullWidth
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="判定したい単語を入力"
        />
        {normalizedQuery !== '' && (
          <Box mt={1}>
            {queryHit ? (
              queryActual ? (
                <ResultOk>判定: 「ある」 — 実際に登録されています</ResultOk>
              ) : (
                <ResultWarn>
                  判定: 「ある」 — しかし登録されていません。これが偽陽性です
                </ResultWarn>
              )
            ) : (
              <ResultNo>判定: 「ない」 — 確実に未登録です</ResultNo>
            )}
            <Typography variant="body2" mt={0.5}>
              ハッシュ位置: {queryPositions.join(', ')}
            </Typography>
          </Box>
        )}
      </Section>

      <Section>
        <Typography variant="h6">ビット配列</Typography>
        <Typography variant="body2" color="text.secondary">
          青 = 1 のビット、オレンジ = 判定中の単語が使う位置
        </Typography>
        <Box mt={1}>
          <BitGrid filter={filter} highlight={queryPositions} />
        </Box>
      </Section>

      <Section>
        <Typography variant="h6">4. 偽陽性を探す</Typography>
        <Typography variant="body2">
          適当な単語 (ローマ字っぽい文字列)
          を生成して判定します。未登録なのに「ある」と出れば偽陽性です。
        </Typography>
        <Box display="flex" alignItems="center" gap={2} mt={1}>
          <Button variant="contained" onClick={runTrial}>
            ランダムな単語で試す
          </Button>
          {trials.length > 0 && (
            <Typography>
              {trials.length} 回試行 / 偽陽性 {falsePositives} 回 (
              {formatPercent(falsePositives / trials.length)})
            </Typography>
          )}
        </Box>
        {trials.length > 0 && (
          <StatsTable>
            <thead>
              <tr>
                <th>単語</th>
                <th>フィルターの判定</th>
                <th>実際</th>
              </tr>
            </thead>
            <tbody>
              {trials.slice(0, TRIAL_DISPLAY).map((trial) => (
                <tr key={trial.word}>
                  <td>{trial.word}</td>
                  <td>{trial.filtered ? 'ある' : 'ない'}</td>
                  <td>
                    {trial.filtered && !trial.actual
                      ? '未登録 (偽陽性!)'
                      : trial.actual
                        ? '登録済み'
                        : '未登録'}
                  </td>
                </tr>
              ))}
            </tbody>
          </StatsTable>
        )}
      </Section>
    </Box>
  )
}

const Section = styled.section`
  margin-top: 2rem;
`

const SliderRow = styled.div`
  display: flex;
  align-items: center;
  gap: 1rem;
  max-width: 640px;
`

const StatsTable = styled.table`
  border-collapse: collapse;
  margin-top: 0.5rem;
  th,
  td {
    border: 1px solid #ccc;
    padding: 0.25rem 0.75rem;
    text-align: left;
  }
  th {
    background: #eee;
  }
`

const ResultBase = styled.p`
  font-weight: bold;
  margin: 0;
`
const ResultOk = styled(ResultBase)`
  color: #2e7d32;
`
const ResultNo = styled(ResultBase)`
  color: #555;
`
const ResultWarn = styled(ResultBase)`
  color: #e65100;
`

export default BloomFilterTool
