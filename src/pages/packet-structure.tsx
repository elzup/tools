import Layout from '../components/Layout'
import PacketStructure from '../components/PacketStructure'
import { Title } from '../components/Title'

const title =
  'パケットの層構造 — DNS・DHCP・TLS・traceroute など 11 種を byte 単位で分解'

const PacketStructurePage = () => {
  return (
    <Layout title={title}>
      <Title>{title}</Title>
      <PacketStructure />
    </Layout>
  )
}

export default PacketStructurePage
