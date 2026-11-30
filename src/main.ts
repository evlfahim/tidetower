import './style.css'
import { TideTowerApp } from './ui/game'

const app = document.querySelector<HTMLDivElement>('#app')
if (app) {
  new TideTowerApp(app)
}
