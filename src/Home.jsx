import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ArrowUpRight } from '@phosphor-icons/react';
import { Button, ProductGrid, useShop } from './App';
import { getDerivedBrands, isNewIn } from './catalogHelpers';

const campaigns = [
  {
    title: ['The daily', 'rotation'], image: '/assets/hero.webp',
    alt: 'Two models in olive and charcoal layers with grey running shoes on concrete steps',
    primary: 'Shop new in', to: '/shop?new=true', secondary: 'Shop all', more: '/shop',
  },
  {
    title: ['Terrace', 'classics'], image: '/assets/samba.webp',
    alt: 'White leather Samba with black stripes and a gum sole',
    primary: 'Shop Samba', to: '/shop?silhouette=Samba', secondary: 'All sneakers', more: '/shop?category=Sneakers',
  },
  {
    title: ['Heavy', 'layers'], image: '/assets/hoodie.webp',
    alt: 'Folded olive hoodie with tonal drawstrings',
    primary: 'Shop hoodies', to: '/shop?category=Clothing&subcategory=Hoodies+%26+Sweats',
    secondary: 'All clothing', more: '/shop?category=Clothing',
  },
];

function Campaign({ hasArrivals }) {
  const [index, setIndex] = useState(0);
  const slide = index === 0 && !hasArrivals
    ? { ...campaigns[0], primary: 'Shop all', to: '/shop', secondary: 'Brands', more: '/brands' }
    : campaigns[index];
  const move = (step) => setIndex(current => (current + step + campaigns.length) % campaigns.length);
  return (
    <section className={'campaign ' + (index ? 'studio-shot' : 'street-shot')} aria-label="District edits" aria-roledescription="carousel">
      <img className="campaign-image" key={slide.image} src={slide.image} alt={slide.alt} fetchPriority="high" />
      <div className="campaign-copy" aria-live="polite" aria-atomic="true">
        <span className="campaign-index">District edit &nbsp; / &nbsp; 0{index + 1}</span>
        <h1>{slide.title[0]}<br />{slide.title[1]}<span>.</span></h1>
        <div className="campaign-links">
          <Button className="button-lime" to={slide.to}>{slide.primary} <ArrowRight size={20} /></Button>
          <Link to={slide.more}>{slide.secondary} <ArrowUpRight size={17} /></Link>
        </div>
      </div>
      <div className="campaign-controls">
        <button aria-label="Previous edit" onClick={() => move(-1)}><ArrowLeft size={19} /></button>
        <button aria-label="Next edit" onClick={() => move(1)}><ArrowRight size={19} /></button>
        <div className="campaign-track" aria-hidden="true">
          {campaigns.map((entry, i) => <span className={index === i ? 'current' : ''} key={entry.image} />)}
        </div>
        <span>0{index + 1} / 0{campaigns.length}</span>
      </div>
    </section>
  );
}

const categories = ['Sneakers', 'Clothing', 'Accessories'];
const departments = [
  ['Sneakers', 'air-max'], ['Clothing', 'sweatshirt'], ['Accessories', 'cap'],
];

export function Home() {
  const { products } = useShop();
  const [department, setDepartment] = useState('All');
  const arrivals = products.filter(isNewIn).sort((a, b) => (b.addedAt || '').localeCompare(a.addedAt || ''));
  const selection = arrivals.length ? arrivals : products;
  const active = selection.filter(p => department === 'All' || p.category === department);
  const brands = getDerivedBrands(products);
  const target = new URLSearchParams();
  if (arrivals.length) target.set('new', 'true');
  if (department !== 'All') target.set('category', department);
  return (
    <>
      <Campaign hasArrivals={arrivals.length > 0} />
      <section className="section arrivals">
        <div className="collection-heading">
          <h2>{arrivals.length ? 'New in' : 'The collection'}</h2>
          <div className="collection-tabs" role="group" aria-label="Filter collection">
            {['All', ...categories].filter(name => name === 'All' || selection.some(p => p.category === name)).map(name =>
              <button key={name} aria-pressed={department === name} onClick={() => setDepartment(name)}>{name}</button>
            )}
          </div>
          <Link to={'/shop?' + target}>View all <ArrowRight size={18} /></Link>
        </div>
        {active.length ? <ProductGrid products={active.slice(0, 8)} /> :
          <p role="status">The collection is currently empty. Check back soon.</p>}
      </section>
      <section className="section departments" aria-label="Shop by category">
        {departments.map(([name, image]) => (
          <Link key={name} to={'/shop?category=' + name}>
            <img src={'/assets/' + image + '.webp'} alt="" loading="lazy" />
            <h2>{name}<ArrowUpRight size={28} /></h2>
          </Link>
        ))}
      </section>
      <section className="section label-index">
        <div className="collection-heading">
          <h2>Featured brands</h2>
          <Link to="/brands">All brands <ArrowRight size={18} /></Link>
        </div>
        <div className="label-links">
          {brands.slice(0, 12).map(({ name, count }) =>
            <Link key={name} to={'/shop?brand=' + encodeURIComponent(name)}>{name} <sup>{count}</sup><ArrowUpRight size={18} /></Link>
          )}
        </div>
      </section>
    </>
  );
}
