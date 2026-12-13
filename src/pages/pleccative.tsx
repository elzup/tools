import Layout from '../components/Layout'
import PleccativeTool from '../components/Pleccative'
import { Title } from '../components/Title'

const title = 'Pleccative 数の掛け算表'

const PleccativePage = () => {
  return (
    <Layout title={title}>
      <Title>{title}</Title>
      <PleccativeTool />
    </Layout>
  )
}

export default PleccativePage
