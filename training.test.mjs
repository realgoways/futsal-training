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
