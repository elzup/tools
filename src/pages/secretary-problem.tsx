import dynamic from 'next/dynamic'
import Layout from '../components/Layout'
import { Title } from '../components/Title'

// 初回表示で数十万回の試行を回すので、SSR では計算させない
const SecretaryProblem = dynamic(
  () => import('../components/SecretaryProblem'),
  { ssr: false }
)

const title = '秘書問題 (評価ノイズあり)'

const SecretaryProblemPage = () => {
  return (
    <Layout title={title}>
      <Title>{title}</Title>
      <SecretaryProblem />
    </Layout>
  )
}

export default SecretaryProblemPage
