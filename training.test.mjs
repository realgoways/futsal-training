import {test} from 'node:test';
import assert from 'node:assert/strict';
import schema from './tools/training/schema.js';

test('reuse the first drill per URL within each training category',()=>{
  const url='https://example.org/a', extra='https://example.org/b';
  const weeks=[{
    ballMastery:[{description:'touch'}],ballMasteryVideo:[url],
    basic:[{description:'pass',point:'look up'}],basicVideo:[' '+url+' ',extra],
    advanced:[{description:'later'}],advancedVideo:[url,'','javascript:void(0)']
  }];
  const months=[{date:'2027-01',isPublic:false,weeks}];
  assert.equal(schema.trainingLibrary(months,'ballMastery')[0].description,'touch');
  for(const key of ['basic','advanced']){
    const entries=schema.trainingLibrary(months,key);
    assert.deepEqual(entries.map(e=>[e.url,e.description,e.point]),[[url,'pass','look up'],[extra,'','']]);
    entries[0].description='edited';
    assert.equal(weeks[0].basic[0].description,'pass');
  }
});

test('warm-ups accept up to five title and HTTP URL pairs and skip empty rows',()=>{
  const item={title:'Warm-up',url:'https://example.org/watch'};
  const five=Array(5).fill(item);
  assert.deepEqual(schema.warmupItems(five),five);
  assert.deepEqual(schema.warmupItems([{title:'',url:''},item]),[item]);
  assert.throws(()=>schema.warmupItems([...five,item]));
  assert.throws(()=>schema.warmupItems([{...item,url:'javascript:void(0)'}]));
  assert.throws(()=>schema.warmupItems([{...item,title:' '}]));
});

test('warm-up descriptions preserve line breaks and remain optional',()=>{
  const item={title:'Warm-up',url:'https://example.org/watch'};
  const description='First\nSecond';
  assert.deepEqual(schema.warmupItems([{...item,description},item]),[{...item,description},item]);
  assert.throws(()=>schema.warmupItems([{title:'',description,url:''}]));
});
