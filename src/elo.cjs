'use strict';
// Experimental only. Never writes ratings or trusts the client.
const INITIAL_RATING=1000,K=32;
const validRating=n=>Number.isSafeInteger(n)&&n>=0&&n<=10000;
function expected(a,b){if(!validRating(a)||!validRating(b))throw new RangeError('rating');return 1/(1+10**((b-a)/400));}
function calculate(a,b,score){if(![0,.5,1].includes(score))throw new RangeError('score');const delta=Math.max(-a,Math.min(b,Math.round(K*(score-expected(a,b)))));return {left:a+delta,right:b-delta,delta};}
function windowAt(waitMs){return Math.min(300,100+50*Math.floor(Math.max(0,waitMs)/10000));}
module.exports=Object.freeze({INITIAL_RATING,K,validRating,expected,calculate,windowAt});
