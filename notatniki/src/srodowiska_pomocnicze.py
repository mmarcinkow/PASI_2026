from heapq import heappop, heappush
from itertools import count


class Environment:
    """Środowisko opisane stanami, działaniami, przejściami i kosztami."""

    def __init__(self, initial_state):
        """Zapamiętaj stan początkowy środowiska."""
        self.initial_state = initial_state

    def is_state(self, state):
        """Zwróć True wtedy i tylko wtedy, gdy state należy do S."""
        raise NotImplementedError

    def actions(self, state):
        """Zwróć działania dostępne w stanie state: kolekcję lub iterator.

        Argument state powinien być poprawnym stanem środowiska.
        """
        raise NotImplementedError

    def transition(self, state, action):
        """Zwróć stan T(state, action), nie zmieniając obiektu state.

        Działanie action powinno należeć do actions(state).
        Wynik powinien być poprawnym stanem środowiska.
        """
        raise NotImplementedError

    def is_goal(self, state):
        """Dla poprawnego stanu sprawdź, czy należy do zbioru celów F."""
        raise NotImplementedError

    def cost(self, state, action):
        """Zwróć koszt pojedynczego działania c(state, action).

        Koszt może zależeć od stanu i działania. Koszt całej drogi
        oblicza algorytm przeszukiwania, sumując koszty działań.
        """
        raise NotImplementedError


class Stack:
    def __init__(self):
        self.items = []

    def is_empty(self):
        """Sprawdź, czy stos jest pusty."""
        return not self.items

    def push(self, item):
        """Dodaj element na wierzch stosu."""
        self.items.append(item)

    def pop(self):
        """Zdejmij i zwróć element z wierzchu; pusty stos daje IndexError."""
        return self.items.pop()

    def peek(self):
        """Zwróć element z wierzchu bez zdejmowania; pusty stos daje IndexError."""
        return self.items[-1]

    def size(self):
        """Zwróć liczbę elementów na stosie."""
        return len(self.items)


class PriorityQueue:
    """Kolejka, która jako pierwszy pobiera wpis o najmniejszym priorytecie."""

    def __init__(self):
        self._items = []
        self._order = count()

    def push(self, item, priority):
        """Dodaj wpis z podanym priorytetem."""
        heappush(self._items, (priority, next(self._order), item))

    def pop(self):
        """Usuń i zwróć parę (element, priorytet); pusta kolejka daje IndexError."""
        priority, _, item = heappop(self._items)
        return item, priority

    def is_empty(self):
        """Sprawdź, czy kolejka jest pusta."""
        return not self._items
