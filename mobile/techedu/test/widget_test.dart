import 'package:flutter_test/flutter_test.dart';
import 'package:techedu/main.dart';

void main() {
  testWidgets('TechEduApp renders', (WidgetTester tester) async {
    await tester.pumpWidget(const TechEduApp());
    expect(find.byType(TechEduApp), findsOneWidget);
  });
}
