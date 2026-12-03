import Layout from '../components/Layout'
import NontransitiveDice from '../components/NontransitiveDice'
import { Title } from '../components/Title'

const title = '4 すくみのサイコロ'

const NontransitiveDicePage = () => {
  return (
    <Layout title={title}>
      <Title>{title}</Title>
      <NontransitiveDice />
    </Layout>
  )
}

export default NontransitiveDicePage
