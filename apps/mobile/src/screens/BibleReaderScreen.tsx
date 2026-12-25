import React, { useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useBibleBooks, useBibleChapter, useAddBookmark } from '../api/bible';
import FlameMark from '../components/FlameMark';
import ScreenHeader from '../components/ScreenHeader';
import { colors, type, space, radius } from '../theme';

type Place = { bookId: string; chapter: number; verseStart?: number; verseEnd?: number };

export default function BibleReaderScreen({ route }: any) {
  const [place, setPlace] = useState<Place>({ bookId: 'JHN', chapter: 3, ...route.params });
  // The book whose chapters are being chosen, 'books' for the list of books, or null when reading.
  const [picking, setPicking] = useState<string | null>(null);
  const scroll = useRef<ScrollView>(null);

  // A second verse opened while the reader is already on screen.
  useEffect(() => {
    if (route.params?.bookId) {
      setPlace(route.params);
      setPicking(null);
    }
  }, [route.params]);

  const { data: books } = useBibleBooks();
  const { data: passage, isLoading, isError, refetch } = useBibleChapter(place.bookId, place.chapter);
  const addBookmark = useAddBookmark();

  const book = books?.find((b: any) => b.id === place.bookId);
  const name = book?.name ?? '';
  const lastChapter = book?.chapters ?? place.chapter;
  const open = (bookId: string, chapter: number) => {
    setPlace({ bookId, chapter });
    setPicking(null);
    addBookmark.reset();
  };
  const highlighted = (verse: number) => !!place.verseStart && verse >= place.verseStart && verse <= (place.verseEnd ?? place.verseStart);

  if (picking) {
    const chosen = books?.find((b: any) => b.id === picking);
    return (
      <View style={styles.container}>
        <ScreenHeader title={chosen ? chosen.name : 'Choose a Book'} />
        <ScrollView contentContainerStyle={styles.content}>
          <TouchableOpacity onPress={() => setPicking(chosen ? 'books' : null)} style={styles.cancel} accessibilityRole="button">
            <Text style={styles.link}>{chosen ? 'All books' : `Back to ${name} ${place.chapter}`}</Text>
          </TouchableOpacity>
          {chosen ? (
            <View style={styles.grid}>
              {Array.from({ length: chosen.chapters ?? 1 }, (_, i) => i + 1).map((chapter) => (
                <TouchableOpacity key={chapter} style={styles.chapter} onPress={() => open(chosen.id, chapter)} accessibilityRole="button" accessibilityLabel={`${chosen.name} chapter ${chapter}`}>
                  <Text style={styles.chapterText}>{chapter}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            (['OT', 'NT'] as const).map((testament) => (
              <View key={testament}>
                <Text style={styles.testament}>{testament === 'OT' ? 'Old Testament' : 'New Testament'}</Text>
                <View style={styles.grid}>
                  {books?.filter((b: any) => b.testament === testament).map((b: any) => (
                    <TouchableOpacity
                      key={b.id} style={[styles.book, b.id === place.bookId && styles.bookOn]}
                      onPress={() => (b.chapters === 1 ? open(b.id, 1) : setPicking(b.id))} accessibilityRole="button" accessibilityLabel={b.name}
                    >
                      <Text style={[styles.bookText, b.id === place.bookId && styles.bookTextOn]}>{b.name}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ))
          )}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScreenHeader title="Bible" />
      <View style={styles.bar}>
        <TouchableOpacity style={styles.picker} onPress={() => setPicking('books')} accessibilityRole="button" accessibilityLabel={`${name} chapter ${place.chapter}. Tap to choose another`}>
          <Text style={styles.pickerText} numberOfLines={1}>{name} {place.chapter}</Text>
          <Ionicons name="chevron-down" size={18} color={colors.indigo} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => addBookmark.mutate({ bookId: place.bookId, chapter: place.chapter, verseStart: place.verseStart ?? 1, referenceLabel: `${name} ${place.chapter}` })}
          disabled={!book || addBookmark.isPending || addBookmark.isSuccess} hitSlop={10}
          accessibilityRole="button" accessibilityLabel={`Save ${name} ${place.chapter} to bookmarks`}
        >
          <Text style={styles.link}>{addBookmark.isSuccess ? 'Saved' : 'Save'}</Text>
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <View style={styles.loading}><FlameMark size={32} /></View>
      ) : isError || !passage ? (
        <View style={styles.loading}>
          <Text style={styles.problem}>This chapter couldn't be loaded.</Text>
          <TouchableOpacity onPress={() => refetch()} accessibilityRole="button"><Text style={styles.link}>Try again</Text></TouchableOpacity>
        </View>
      ) : (
        <ScrollView key={`${place.bookId}${place.chapter}:${place.verseStart ?? ''}`} ref={scroll} style={{ flex: 1 }} contentContainerStyle={styles.content}>
          {passage.verses?.length ? passage.verses.map((v: any) => (
            <Text
              key={`${place.bookId}${place.chapter}:${v.verse}`}
              style={[styles.verse, highlighted(v.verse) && styles.verseOn]} maxFontSizeMultiplier={1.6}
              // Brings the verse someone came for into view.
              onLayout={v.verse === place.verseStart && v.verse > 1
                ? (event) => scroll.current?.scrollTo({ y: Math.max(0, event.nativeEvent.layout.y - 60), animated: false })
                : undefined}
            >
              <Text style={styles.number}>{v.verse}  </Text>{v.text}
            </Text>
          )) : <Text style={styles.verse} maxFontSizeMultiplier={1.6}>{passage.text}</Text>}
          <Text style={styles.copyright}>King James Version</Text>
        </ScrollView>
      )}

      <View style={styles.nav}>
        <NavButton label="Previous" disabled={place.chapter <= 1} onPress={() => open(place.bookId, place.chapter - 1)} />
        <NavButton label="Next" disabled={place.chapter >= lastChapter} onPress={() => open(place.bookId, place.chapter + 1)} />
      </View>
    </View>
  );
}

function NavButton({ label, disabled, onPress }: { label: string; disabled: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.navButton} onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={`${label} chapter`} accessibilityState={{ disabled }}>
      <Text style={[styles.navText, disabled && styles.navOff]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.parchment },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingBottom: space.md },
  picker: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.card, borderRadius: radius.pill, paddingHorizontal: space.lg, minHeight: 44 },
  pickerText: { flexShrink: 1, color: colors.indigo, fontWeight: '700', fontSize: type.size.base },
  link: { color: colors.flameDeep, fontWeight: '700', fontSize: type.size.base },
  loading: { flex: 1, alignItems: 'center', paddingTop: 60, gap: space.md },
  problem: { color: colors.mutedText, fontSize: type.size.base },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xl },
  verse: { color: colors.text, fontFamily: type.fontFamily.body, fontSize: type.size.md, lineHeight: 28, paddingVertical: 3, paddingHorizontal: space.sm, borderRadius: radius.sm },
  verseOn: { backgroundColor: 'rgba(198,146,59,0.18)' },
  number: { color: colors.flameDeep, fontSize: type.size.xs, fontWeight: '700' },
  copyright: { color: colors.mutedText, fontSize: type.size.xs, marginTop: space.lg, paddingHorizontal: space.sm },
  nav: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.divider, backgroundColor: colors.card },
  navButton: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 50 },
  navText: { color: colors.indigo, fontWeight: '700', fontSize: type.size.base },
  navOff: { color: colors.divider },
  cancel: { minHeight: 40, justifyContent: 'center', marginBottom: space.sm },
  testament: { color: colors.mutedText, fontWeight: '600', fontSize: type.size.sm, marginTop: space.md, marginBottom: space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  book: { borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.card, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 40, justifyContent: 'center' },
  bookOn: { backgroundColor: colors.indigo, borderColor: colors.indigo },
  bookText: { color: colors.text, fontSize: type.size.sm },
  bookTextOn: { color: '#fff', fontWeight: '700' },
  chapter: { width: 52, height: 48, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.card, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  chapterText: { color: colors.text, fontWeight: '600', fontSize: type.size.base },
});
