import dynamic from 'next/dynamic'
import Layout from '../components/Layout'
import { Title } from '../components/Title'

// requestAnimationFrame と重い数値計算をクライアントだけで回す
const LaunchOrbit = dynamic(() => import('../components/LaunchOrbit'), {
  ssr: false,
})

const title = '地球から打ち出したらどこへ行く？'

const LaunchOrbitPage = () => {
  return (
    <Layout title={title}>
      <Title>{title}</Title>
      <LaunchOrbit />
    </Layout>
  )
}

export default LaunchOrbitPage
