import { ArrowUpRight } from '@phosphor-icons/react';

export default function PortfolioDemoBadge() {
  return (
    <aside className="demo-strip" aria-label="Demo notice" data-demo-badge="portfolio">
      <span>Portfolio demo <span>· Sample products, nothing ships</span></span>
      <a href="https://teddy-qyuon-portfolio.vercel.app/#projects" target="_blank" rel="noopener noreferrer">
        View portfolio <ArrowUpRight size={14} />
      </a>
    </aside>
  );
}
