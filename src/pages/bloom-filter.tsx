import BloomFilterTool from '../components/BloomFilter'
import Layout from '../components/Layout'
import { Title } from '../components/Title'

const title = 'ブルームフィルター (単語判定)'

const BloomFilterPage = () => {
  return (
    <Layout title={title}>
      <Title>{title}</Title>
      <BloomFilterTool />
    </Layout>
  )
}

export default BloomFilterPage
