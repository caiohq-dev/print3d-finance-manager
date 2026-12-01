import { HashRouter, Navigate, NavLink, Route, Routes } from 'react-router'
import ErrorBoundary from './componentes/ErrorBoundary'
import Calculadora from './paginas/Calculadora'
import CalculadoraConfiguracoes from './paginas/CalculadoraConfiguracoes'
import Categorias from './paginas/Categorias'
import CategoriaForm from './paginas/CategoriaForm'
import Dados from './paginas/Dados'
import Despesas from './paginas/Despesas'
import DespesaForm from './paginas/DespesaForm'
import InsumoForm from './paginas/InsumoForm'
import Insumos from './paginas/Insumos'
import NaoEncontrada from './paginas/NaoEncontrada'
import ProdutoForm from './paginas/ProdutoForm'
import Produtos from './paginas/Produtos'
import Resumo from './paginas/Resumo'
import Vendas from './paginas/Vendas'
import VendaForm from './paginas/VendaForm'

function Layout(): React.JSX.Element {
  return (
    <div className="app">
      <header className="cabecalho">
        <h1>Financeiro — Impressão 3D</h1>
        <nav className="menu">
          <NavLink to="/resumo" className={({ isActive }) => (isActive ? 'ativo' : undefined)}>
            Resumo
          </NavLink>
          <NavLink to="/vendas" className={({ isActive }) => (isActive ? 'ativo' : undefined)}>
            Vendas
          </NavLink>
          <NavLink to="/despesas" className={({ isActive }) => (isActive ? 'ativo' : undefined)}>
            Despesas
          </NavLink>
          <NavLink to="/categorias" className={({ isActive }) => (isActive ? 'ativo' : undefined)}>
            Categorias
          </NavLink>
          <NavLink to="/insumos" className={({ isActive }) => (isActive ? 'ativo' : undefined)}>
            Insumos
          </NavLink>
          <NavLink to="/produtos" className={({ isActive }) => (isActive ? 'ativo' : undefined)}>
            Produtos
          </NavLink>
          <NavLink to="/dados" className={({ isActive }) => (isActive ? 'ativo' : undefined)}>
            Dados
          </NavLink>
        </nav>
      </header>
      <main className="conteudo">
        <Routes>
          <Route path="/" element={<Navigate to="/resumo" replace />} />
          <Route path="/resumo" element={<Resumo />} />
          <Route path="/vendas" element={<Vendas />} />
          <Route path="/vendas/nova" element={<VendaForm key="nova" />} />
          <Route path="/vendas/:id/editar" element={<VendaForm key="editar" />} />
          <Route path="/despesas" element={<Despesas />} />
          <Route path="/despesas/nova" element={<DespesaForm key="nova" />} />
          <Route path="/despesas/:id/editar" element={<DespesaForm key="editar" />} />
          <Route path="/categorias" element={<Categorias />} />
          <Route path="/categorias/nova" element={<CategoriaForm key="nova" />} />
          <Route path="/categorias/:id/editar" element={<CategoriaForm key="editar" />} />
          <Route path="/insumos" element={<Insumos />} />
          <Route path="/insumos/nova" element={<InsumoForm key="nova" />} />
          <Route path="/insumos/calculadora" element={<Calculadora />} />
          <Route path="/insumos/configuracoes" element={<CalculadoraConfiguracoes />} />
          <Route path="/insumos/:id/editar" element={<InsumoForm key="editar" />} />
          <Route path="/produtos" element={<Produtos />} />
          <Route path="/produtos/novo" element={<ProdutoForm key="novo" />} />
          <Route path="/produtos/:id/editar" element={<ProdutoForm key="editar" />} />
          <Route path="/dados" element={<Dados />} />
          <Route path="*" element={<NaoEncontrada />} />
        </Routes>
      </main>
    </div>
  )
}

export default function App(): React.JSX.Element {
  return (
    <HashRouter>
      <ErrorBoundary>
        <Layout />
      </ErrorBoundary>
    </HashRouter>
  )
}
