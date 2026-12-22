"""Points the v7 flashcard functions at src/cards.js, which loads after them."""
from src.patching import replace_function

FORWARD = {
    'renderSRSDecks': ('', "window['f08']?.render()"),
    'srsRate': ('card, rating', "return window['f08'].rate(card, rating)"),
    'srsPreviewIntervals': ('card', "return window['f08'].preview(card)"),
    'v7OpenDeck': ('subject', "window['f08'].openDeck(subject)"),
    'v7ShowAddCard': ('subject', "window['f08'].openComposer(subject)"),
    'v7SaveCard': ('subject', "window['f08'].save(subject)"),
    'createSRSCard': ('subject, front, back', "return window['f08'].add(subject, front, back)"),
    'v7DeleteCard': ('subject, id', "window['f08'].remove(subject, id)"),
    'v7StartReviewDeck': ('subject', "window['f08'].reviewDeck(subject)"),
    'v7OpenReviewQueue': ('', "window['f08'].reviewQueue()"),
    'v7RenderReviewCard': ('', "window['f08'].drawRun()"),
    'v7FlipCard': ('', "window['f08'].flip()"),
    'v7RateCard': ('rating', "window['f08'].answer(rating)"),
    'v7CloseSRS': ('', "window['f08'].close()"),
    'getDueCardsCount': ('', "return window['f08']?.dueCount() ?? 0"),
}

def patch(s):
    for name, (args, body) in FORWARD.items():
        s = replace_function(s, name, f'            function {name}({args}) {{ {body}; }}')
    return s
