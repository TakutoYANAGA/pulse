import {test} from 'node:test';
import assert from 'node:assert/strict';
import {guideTopics,guideText} from '../quick-guide.js';
import {factoryPresets} from '../factory.js';
test('guide covers all factory examples exactly once with valid IDs',()=>{
 const ids=guideTopics().flatMap(t=>t.presets);
 assert.equal(new Set(ids).size,ids.length);
 assert.deepEqual(ids.sort(),factoryPresets().map(p=>p.id).sort());
});
test('localized guide retains stable IDs and example mappings',()=>{
 const en=guideTopics('en'),ja=guideTopics('ja');
 assert.equal(en.length,7);
 for(let i=0;i<en.length;i++){assert.equal(en[i].id,ja[i].id);assert.deepEqual(en[i].presets,ja[i].presets);assert.notEqual(en[i].body,ja[i].body);}
 assert.notEqual(guideText('en').confirm,guideText('ja').confirm);
});
test('guide returns independent example lists',()=>{
 const a=guideTopics();a[0].presets.length=0;assert.equal(guideTopics()[0].presets.length,4);
});
