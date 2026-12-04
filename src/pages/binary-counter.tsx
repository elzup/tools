import dynamic from 'next/dynamic'
import Layout from '../components/Layout'
import { Title } from '../components/Title'

const BinaryCounter = dynamic(() => import('../components/BinaryCounter'), {
  ssr: false,
})

const title = '木製バイナリカウンター'

const BinaryCounterPage = () => {
  return (
    <Layout title={title}>
      <Title>{title}</Title>
      <BinaryCounter />
    </Layout>
  )
}

export default BinaryCounterPage
