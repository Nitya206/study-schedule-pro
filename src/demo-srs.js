Study.demos.add('srs','Flashcards',[
 {id:'srs-review',title:'Review due cards',steps:[
  ['Start your review. Only the cards due today show up.','tap [data-review]'],
  ['Answer in your head first, then check.','tap [data-flip]'],
  ['Rate how it felt. Each button shows when the card comes back.','look [data-rate="3"]','tap [data-rate="3"]']]},
 {id:'srs-add',title:'Make a card',steps:[
  ['Write a question and its answer.','type textarea[name=front] | What does FIFO mean?','type textarea[name=back] | First in, first out'],
  ['Add it, and it joins the cards to review.','tap [data-add]','look [data-review]']]},
 {id:'srs-paste',title:'Paste many cards',steps:[
  ['Already have notes? Add many cards at once.','tap [data-paste]'],
  ['Put one card on each line, with a dash before the answer.','pick textarea[name=list] | Root of a tree - The top node\nLeaf node - A node with no children'],
  ['Add them, and your review grows.','tap dialog button ~ Add','look [data-review]']]},
 {id:'srs-deck',title:'Study one subject',steps:[
  ['Open a deck to see its cards. You can search and fix any of them here.','tap [data-deck="CSE205"]','look input[name=search]'],
  ['Review just this subject when its exam is close and you have no time for the rest.','tap [data-deckrun="CSE205"]','look dialog [data-flip]']]}
])
