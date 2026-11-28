class UserProfile {
  final int id;
  final String userName;
  final String email;
  final String fullName;
  final String role;
  final String avatarUrl;

  const UserProfile({
    required this.id,
    required this.userName,
    required this.email,
    required this.fullName,
    required this.role,
    this.avatarUrl = '',
  });

  factory UserProfile.fromJson(Map<String, dynamic> j) => UserProfile(
        id: (j['id'] as num?)?.toInt() ?? 0,
        userName: (j['userName'] ?? '').toString(),
        email: (j['email'] ?? '').toString(),
        fullName: (j['fullName'] ?? j['userName'] ?? 'Học viên').toString(),
        role: (j['role'] ?? 'STUDENT').toString(),
        avatarUrl: (j['avatarUrl'] ?? '').toString(),
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'userName': userName,
        'email': email,
        'fullName': fullName,
        'role': role,
        'avatarUrl': avatarUrl,
      };
}

class CourseModel {
  final int id;
  final String title;
  final String description;
  final String category;
  final String level;
  final String instructor;
  final int totalLessons;
  final bool enrolled;
  final int completedLessons;
  final int progressPct;

  const CourseModel({
    required this.id,
    required this.title,
    required this.description,
    required this.category,
    required this.level,
    required this.instructor,
    required this.totalLessons,
    required this.enrolled,
    required this.completedLessons,
    required this.progressPct,
  });

  factory CourseModel.fromJson(Map<String, dynamic> j) => CourseModel(
        id: (j['id'] as num?)?.toInt() ?? 0,
        title: (j['title'] ?? '').toString(),
        description: (j['description'] ?? '').toString(),
        category: (j['category'] ?? 'Tin học').toString(),
        level: (j['level'] ?? 'Cơ bản').toString(),
        instructor: (j['instructor'] ?? 'Giảng viên TechEdu').toString(),
        totalLessons: (j['totalLessons'] as num?)?.toInt() ?? 0,
        enrolled: j['enrolled'] == true,
        completedLessons: (j['completedLessons'] as num?)?.toInt() ?? 0,
        progressPct: (j['progressPct'] as num?)?.toInt() ?? 0,
      );
}

class LessonModel {
  final int id;
  final int courseId;
  final String title;
  final String description;
  final String content;
  final String videoUrl;
  final int orderIndex;
  final bool completed;

  const LessonModel({
    required this.id,
    required this.courseId,
    required this.title,
    required this.description,
    required this.content,
    required this.videoUrl,
    required this.orderIndex,
    required this.completed,
  });

  factory LessonModel.fromJson(Map<String, dynamic> j) => LessonModel(
        id: (j['id'] as num?)?.toInt() ?? 0,
        courseId: (j['courseId'] as num?)?.toInt() ?? 0,
        title: (j['title'] ?? '').toString(),
        description: (j['description'] ?? '').toString(),
        content: (j['content'] ?? '').toString(),
        videoUrl: (j['videoUrl'] ?? '').toString(),
        orderIndex: (j['orderIndex'] as num?)?.toInt() ?? 0,
        completed: j['completed'] == true,
      );
}

class ExamModel {
  final int id;
  final String title;
  final String description;
  final String category;
  final int durationMinutes;
  final int totalQuestions;
  final int passMark;

  const ExamModel({
    required this.id,
    required this.title,
    required this.description,
    required this.category,
    required this.durationMinutes,
    required this.totalQuestions,
    required this.passMark,
  });

  factory ExamModel.fromJson(Map<String, dynamic> j) => ExamModel(
        id: (j['id'] as num?)?.toInt() ?? 0,
        title: (j['title'] ?? '').toString(),
        description: (j['description'] ?? '').toString(),
        category: (j['category'] ?? 'Tin học').toString(),
        durationMinutes: (j['durationMinutes'] as num?)?.toInt() ?? 45,
        totalQuestions: (j['totalQuestions'] as num?)?.toInt() ?? 0,
        passMark: (j['passMark'] as num?)?.toInt() ?? 70,
      );
}

class ExamQuestionModel {
  final int id;
  final String questionText;
  final String optionA;
  final String optionB;
  final String? optionC;
  final String? optionD;

  const ExamQuestionModel({
    required this.id,
    required this.questionText,
    required this.optionA,
    required this.optionB,
    this.optionC,
    this.optionD,
  });

  factory ExamQuestionModel.fromJson(Map<String, dynamic> j) => ExamQuestionModel(
        id: (j['id'] as num?)?.toInt() ?? 0,
        questionText: (j['questionText'] ?? '').toString(),
        optionA: (j['optionA'] ?? '').toString(),
        optionB: (j['optionB'] ?? '').toString(),
        optionC: j['optionC']?.toString(),
        optionD: j['optionD']?.toString(),
      );
}

class ChallengeModel {
  final int id;
  final String title;
  final String description;
  final String difficulty;
  final int points;
  final List<String> allowedLanguages;
  final Map<String, String> starterCodes;
  final bool solved;

  const ChallengeModel({
    required this.id,
    required this.title,
    required this.description,
    required this.difficulty,
    required this.points,
    required this.allowedLanguages,
    required this.starterCodes,
    required this.solved,
  });

  factory ChallengeModel.fromJson(Map<String, dynamic> j) {
    final langs = (j['allowedLanguages'] as List?)?.map((e) => e.toString()).toList() ?? ['PYTHON'];
    final starters = <String, String>{};
    if (j['starterCodes'] is Map) {
      (j['starterCodes'] as Map).forEach((k, v) => starters[k.toString()] = v.toString());
    }
    return ChallengeModel(
      id: (j['id'] as num?)?.toInt() ?? 0,
      title: (j['title'] ?? '').toString(),
      description: (j['description'] ?? '').toString(),
      difficulty: (j['difficulty'] ?? 'EASY').toString(),
      points: (j['points'] as num?)?.toInt() ?? 100,
      allowedLanguages: langs,
      starterCodes: starters,
      solved: j['solved'] == true,
    );
  }
}

class ClassroomModel {
  final int id;
  final String title;
  final String description;
  final String subject;
  final String instructorName;
  final String status;
  final String platform;
  final String meetingUrl;
  final String scheduleText;

  const ClassroomModel({
    required this.id,
    required this.title,
    required this.description,
    required this.subject,
    required this.instructorName,
    required this.status,
    required this.platform,
    required this.meetingUrl,
    required this.scheduleText,
  });

  factory ClassroomModel.fromJson(Map<String, dynamic> j) => ClassroomModel(
        id: (j['id'] as num?)?.toInt() ?? 0,
        title: (j['title'] ?? '').toString(),
        description: (j['description'] ?? '').toString(),
        subject: (j['subject'] ?? 'CNTT').toString(),
        instructorName: (j['instructorName'] ?? 'Giảng viên').toString(),
        status: (j['status'] ?? 'UPCOMING').toString(),
        platform: (j['platform'] ?? 'GOOGLE_MEET').toString(),
        meetingUrl: (j['meetingUrl'] ?? '').toString(),
        scheduleText: (j['scheduleText'] ?? '').toString(),
      );
}

class ChatMessageModel {
  final String text;
  final bool isUser;
  final List<String> sources;

  const ChatMessageModel({
    required this.text,
    required this.isUser,
    this.sources = const [],
  });
}
