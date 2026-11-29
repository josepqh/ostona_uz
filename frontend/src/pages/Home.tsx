import { Collections } from '../components/Collections'
import { HeroSofa } from '../components/HeroSofa'
import { useTitle } from '../lib'
import { ProductTabs } from '../components/ProductTabs'
import { Benefits, Editorial, Showroom } from '../components/Sections'

export default function Home() {
  useTitle('')
  return (
    <>
      <HeroSofa />
      <Collections />
      <ProductTabs />
      <Editorial />
      <Benefits />
      <Showroom />
    </>
  )
}

export function ShowroomPage() {
  useTitle('Shourum')
  return (
    <>
      <Showroom />
      <Benefits />
    </>
  )
}
