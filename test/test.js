import { describe, it } from 'node:test';
import assert from 'node:assert';
import { compilePxtlToJsx } from '../src/index.js';

describe('PXTL to JSX Compiler', () => {
  describe('Component Definition', () => {
    it('should compile simple greeting component', async () => {
      const input = `
<px:def fn="Greeting" args="name">
  <div class="greeting">
    <h1>Hello, {?_ name ?}!</h1>
  </div>
</px:def>
      `;
      const result = await compilePxtlToJsx(input);
      assert(result.includes('function Greeting'), 'Should generate function declaration');
    });
  });

  describe('Conditional Rendering', () => {
    it('should compile if/else blocks', async () => {
      const input = `
<px:def fn="UserGreeting" args="name, isLoggedIn">
  <div>
    <px:if test="isLoggedIn">
      <p>Welcome back, {?_ name ?}!</p>
    </px:if>
    <px:else>
      <p>Please log in.</p>
    </px:else>
  </div>
</px:def>
      `;
      const result = await compilePxtlToJsx(input);
      assert(result.includes('isLoggedIn &&'), 'Should generate conditional rendering');
    });

    it('should compile elif conditionals', async () => {
      const input = `
<px:def fn="ElifTest" args="a b">
  <div>
    <px:if test="a">A</px:if>
    <px:elif test="b">B</px:elif>
  </div>
</px:def>
      `;
      const result = await compilePxtlToJsx(input);
      assert(result.includes('b && "B"'), 'Should generate elif condition');
    });

    it('should compile anif conditionals', async () => {
      const input = `
<px:def fn="AnifTest" args="a c">
  <div>
    <px:if test="a">A</px:if>
    <px:anif test="c">C</px:anif>
  </div>
</px:def>
      `;
      const result = await compilePxtlToJsx(input);
      assert(result.includes('c && "C"'), 'Should generate anif condition');
    });

    it('should compile orif conditionals', async () => {
      const input = `
<px:def fn="OrifTest" args="a b">
  <div>
    <px:if test="a">A</px:if>
    <px:orif test="b">D</px:orif>
  </div>
</px:def>
      `;
      const result = await compilePxtlToJsx(input);
      assert(result.includes('b && "D"'), 'Should generate orif condition');
    });

    it('should compile px:if attributes', async () => {
      const input = `
<px:def fn="AttrIfTest" args="cond">
  <div px:if="cond">Show</div>
</px:def>
      `;
      const result = await compilePxtlToJsx(input);
      assert(result.includes('cond &&'), 'Should generate conditional attribute');
    });
  });

  describe('List Rendering', () => {
    it('should compile for loops', async () => {
      const input = `
<px:def fn="ItemList" args="items">
  <ul>
    <px:for in="items" item="item" index="i">
      <li>{?_ item ?}</li>
    </px:for>
  </ul>
</px:def>
      `;
      const result = await compilePxtlToJsx(input);
      assert(result.includes('items.map'), 'Should generate map function');
    });
  });

  describe('Special Elements', () => {
    it('should handle while loops', async () => {
      const input = `
<px:def fn="WhileTest" args="cond">
  <px:while test="cond">
    <span>Loop</span>
  </px:while>
</px:def>
      `;
      const result = await compilePxtlToJsx(input);
      assert(result.includes('TODO: px:while'), 'Should handle while loop placeholder');
    });

    it('should handle none elements', async () => {
      const input = `
<px:def fn="NoneTest">
  <px:none><span>Child</span></px:none>
</px:def>
      `;
      const result = await compilePxtlToJsx(input);
      assert(result.includes('Child'), 'Should unwrap none elements');
    });

    it('should handle dynamic tag names and attributes', async () => {
      const input = `
<px:def fn="TagAttrTest" args="props">
  <div px:tagname="section" px:attr="props">Content</div>
</px:def>
      `;
      const result = await compilePxtlToJsx(input);
      assert(result.includes('section'), 'Should handle dynamic tag names');
    });

    it('should handle notes and pseudo-PIs', async () => {
      const input = `
<px:def fn="NoteTest">
  <div>{?px_note This is a note ?}Visible</div>
</px:def>
      `;
      const result = await compilePxtlToJsx(input);
      assert(result.includes('Visible'), 'Should handle notes correctly');
    });
  });
});