// Anything with "null" requires a translation. Contribute to translation via a PR!
const TRANSLATIONS = {
  "onboarding": {
    "home": {
      "welcome": "Chào mừng",
      "getStarted": "Bắt đầu"
    },
    "llm": {
      "title": "Tùy chọn LLM",
      "description": "AnythingLLM hỗ trợ nhiều LLM Provider. Đây sẽ là dịch vụ xử lý các cuộc trò chuyện."
    },
    "userSetup": {
      "title": "Thiết lập Người dùng",
      "description": "Cấu hình cài đặt người dùng của bạn.",
      "howManyUsers": "Có bao nhiêu người sẽ sử dụng Instance này?",
      "justMe": "Chỉ mình tôi",
      "myTeam": "Nhóm của tôi",
      "instancePassword": "Mật khẩu Instance",
      "setPassword": "Bạn có muốn thiết lập mật khẩu không?",
      "passwordReq": "Mật khẩu phải có ít nhất 8 ký tự.",
      "passwordWarn": "Hãy lưu kỹ mật khẩu này vì không có phương thức khôi phục.",
      "adminUsername": "Username tài khoản Admin",
      "adminPassword": "Mật khẩu tài khoản Admin",
      "adminPasswordReq": "Mật khẩu phải có ít nhất 8 ký tự.",
      "teamHint": "Mặc định bạn sẽ là Admin duy nhất. Sau khi hoàn tất thiết lập, bạn có thể tạo và mời thêm User hoặc Admin khác. Đừng để mất mật khẩu vì chỉ Admin mới có thể đặt lại mật khẩu."
    },
    "data": {
      "title": "Xử lý Dữ liệu & Quyền riêng tư",
      "description": "Chúng tôi cam kết minh bạch và đảm bảo quyền kiểm soát đối với dữ liệu cá nhân của bạn.",
      "settingsHint": "Bạn có thể cấu hình lại các tùy chọn này bất kỳ lúc nào trong phần Settings."
    },
    "survey": {
      "title": "Chào mừng đến với AnythingLLM",
      "description": "Giúp chúng tôi hoàn thiện AnythingLLM phù hợp hơn với nhu cầu của bạn. (Tùy chọn)",
      "email": "Email của bạn là gì?",
      "useCase": "Bạn sẽ sử dụng AnythingLLM cho mục đích gì?",
      "useCaseWork": "Cho công việc",
      "useCasePersonal": "Cho mục đích cá nhân",
      "useCaseOther": "Khác",
      "comment": "Bạn biết đến AnythingLLM qua đâu?",
      "commentPlaceholder": "Reddit, Twitter, GitHub, YouTube, v.v. - Hãy cho chúng tôi biết bạn tìm thấy chúng tôi như thế nào!",
      "skip": "Bỏ qua Khảo sát",
      "thankYou": "Cảm ơn phản hồi của bạn!"
    }
  },
  "common": {
    "workspaces-name": "Tên Workspace",
    "selection": "Chọn Model",
    "saving": "Đang lưu...",
    "saved": "Đã lưu",
    "save": "Lưu thay đổi",
    "previous": "Trang trước",
    "next": "Trang tiếp theo",
    "optional": "Tùy chọn",
    "yes": "Có",
    "no": "Không",
    "on": "Bật",
    "none": "Không",
    "stopped": "Đã dừng",
    "search": "Tìm kiếm",
    "username_requirements": "Username phải dài 2-64 ký tự, bắt đầu bằng chữ cái thường và chỉ chứa chữ cái thường, số, dấu gạch dưới, dấu gạch ngang và dấu chấm.",
    "loading": "Đang tải",
    "refresh": "Làm mới",
    "noResults": "Không tìm thấy kết quả"
  },
  "home": {
    "welcome": "Chào mừng",
    "chooseWorkspace": "Chọn một Workspace để bắt đầu chat!",
    "notAssigned": "Hiện tại bạn chưa được cấp quyền vào Workspace nào.\nVui lòng liên hệ Admin để yêu cầu quyền truy cập Workspace.",
    "goToWorkspace": "Đi tới \"{{workspace}}\""
  },
  "settings": {
    "title": "Cài đặt Instance",
    "invites": "Lời mời",
    "users": "Người dùng",
    "workspaces": "Workspaces",
    "workspace-chats": "Workspace Chats",
    "customization": "Tùy chỉnh",
    "interface": "Tùy chọn Giao diện",
    "branding": "Branding & Whitelabeling",
    "chat": "Chat",
    "api-keys": "Developer API",
    "llm": "LLM",
    "transcription": "Transcription",
    "embedder": "Embedder",
    "text-splitting": "Text Splitter & Chunking",
    "image-generation": "Image Generation",
    "voice-speech": "Giọng nói & Speech",
    "vector-database": "Vector Database",
    "embeds": "Chat Embed",
    "security": "Bảo mật",
    "event-logs": "Event Logs",
    "scheduled-jobs": "Scheduled Jobs",
    "privacy": "Quyền riêng tư & Dữ liệu",
    "ai-providers": "AI Providers",
    "agent-skills": "Agent Skills",
    "model-router": "Model Router",
    "community-hub": {
      "title": "Community Hub",
      "trending": "Khám phá Trending",
      "your-account": "Tài khoản của bạn",
      "import-item": "Import Item"
    },
    "admin": "Admin",
    "tools": "Tools",
    "system-prompt-variables": "System Prompt Variables",
    "experimental-features": "Tính năng thử nghiệm",
    "contact": "Liên hệ Hỗ trợ",
    "browser-extension": "Browser Extension",
    "mobile-app": "AnythingLLM Mobile",
    "channels": "Channels",
    "available-channels": {
      "telegram": "Telegram"
    }
  },
  "login": {
    "multi-user": {
      "welcome": "Chào mừng đến với",
      "placeholder-username": "Username",
      "placeholder-password": "Mật khẩu",
      "login": "Đăng nhập",
      "validating": "Đang xác thực...",
      "forgot-pass": "Quên mật khẩu",
      "reset": "Đặt lại"
    },
    "sign-in": "Nhập username và mật khẩu để truy cập Instance {{appName}} của bạn.",
    "password-reset": {
      "title": "Đặt lại Mật khẩu",
      "description": "Cung cấp thông tin cần thiết bên dưới để đặt lại mật khẩu của bạn.",
      "recovery-codes": "Mã khôi phục (Recovery Codes)",
      "back-to-login": "Quay lại Đăng nhập"
    }
  },
  "main-page": {
    "greeting": "Hôm nay tôi có thể giúp gì cho bạn?",
    "greetings": {
      "anytime": {
        "working_on": "Chúng ta đang làm gì hôm nay?",
        "on_your_mind": "Bạn đang nghĩ đến điều gì?",
        "where_to_start": "Chúng ta nên bắt đầu từ đâu?",
        "ready": "Sẵn sàng bất cứ khi nào bạn cần.",
        "think_it_through": "Hãy cùng phân tích kỹ nhé."
      },
      "morning": {
        "good_morning": "Chào buổi sáng",
        "first_today": "Chào buổi sáng. Hôm nay làm gì đầu tiên?",
        "fresh_start": "Khởi đầu mới. Chúng ta bắt đầu từ đâu đây?"
      },
      "afternoon": {
        "good_afternoon": "Chào buổi chiều",
        "tackling": "Chào buổi chiều. Chúng ta đang xử lý việc gì?",
        "next_on_list": "Việc tiếp theo trong danh sách là gì?",
        "keep_moving": "Tiếp tục thôi nào."
      },
      "evening": {
        "good_evening": "Chào buổi tối",
        "finish_strong": "Chào buổi tối. Cùng hoàn thành thật tốt nhé."
      },
      "night": {
        "midnight_oil": "Vẫn đang làm việc khuya à?",
        "late_one": "Làm muộn à? Hãy cùng suy nghĩ thấu đáo nhé.",
        "still_up": "Vẫn còn thức à? Tôi luôn sẵn sàng."
      }
    },
    "quickActions": {
      "createAgent": "Tạo Agent",
      "editWorkspace": "Chỉnh sửa Workspace",
      "uploadDocument": "Tải lên Tài liệu"
    }
  },
  "new-workspace": {
    "title": "Tạo Workspace Mới",
    "placeholder": "Workspace của tôi"
  },
  "workspaces—settings": {
    "general": "Cài đặt Chung",
    "chat": "Cài đặt Chat",
    "vector": "Vector Database",
    "members": "Thành viên",
    "agent": "Cấu hình Agent"
  },
  "general": {
    "vector": {
      "title": "Số lượng Vector",
      "description": "Tổng số vector hiện có trong Vector Database của bạn."
    },
    "names": {
      "description": "Thao tác này chỉ thay đổi tên hiển thị của Workspace."
    },
    "message": {
      "title": "Tin nhắn Gợi ý (Suggested Chat Messages)",
      "description": "Tùy chỉnh các tin nhắn sẽ được gợi ý cho người dùng trong Workspace của bạn.",
      "add": "Thêm tin nhắn mới",
      "save": "Lưu Tin nhắn",
      "heading": "Giải thích cho tôi",
      "body": "các lợi ích của AnythingLLM"
    },
    "delete": {
      "title": "Xóa Workspace",
      "description": "Xóa Workspace này cùng toàn bộ dữ liệu liên quan. Workspace sẽ bị xóa đối với tất cả người dùng.",
      "delete": "Xóa Workspace",
      "deleting": "Đang xóa Workspace...",
      "confirm-start": "Bạn sắp xóa toàn bộ Workspace",
      "confirm-end": ". Thao tác này sẽ xóa tất cả Vector Embedding trong Vector Database của bạn.\n\nCác tệp nguồn gốc sẽ không bị ảnh hưởng. Hành động này không thể hoàn tác."
    }
  },
  "chat": {
    "llm": {
      "title": "Workspace LLM Provider",
      "description": "LLM Provider & Model riêng sẽ được sử dụng cho Workspace này. Mặc định sẽ dùng LLM Provider và cấu hình của hệ thống.",
      "search": "Tìm kiếm tất cả LLM Provider"
    },
    "model": {
      "title": "Workspace Chat Model",
      "description": "Chat Model cụ thể sẽ được sử dụng cho Workspace này. Nếu để trống, hệ thống sẽ dùng tùy chọn LLM mặc định."
    },
    "mode": {
      "title": "Chế độ Chat",
      "automatic": {
        "title": "Agent",
        "description": "sẽ tự động sử dụng các tool nếu Model và Provider hỗ trợ native tool calling.<br />Nếu không hỗ trợ native tool calling, bạn cần dùng lệnh @agent để gọi tool."
      },
      "chat": {
        "title": "Chat",
        "description": "sẽ trả lời dựa trên kiến thức tổng quát của LLM <b>và</b> Context tài liệu tìm được.<br />Bạn sẽ cần dùng lệnh @agent để sử dụng các tool."
      },
      "query": {
        "title": "Query",
        "description": "sẽ <b>chỉ</b> trả lời nếu tìm thấy Context từ tài liệu.<br />Bạn sẽ cần dùng lệnh @agent để sử dụng các tool."
      }
    },
    "history": {
      "title": "Lịch sử Chat",
      "desc-start": "Số lượng tin nhắn trước đó sẽ được đưa vào bộ nhớ ngắn hạn của phản hồi.",
      "recommend": "Khuyến nghị 20. "
    },
    "prompt": {
      "title": "System Prompt",
      "description": "Prompt sẽ được áp dụng cho Workspace này. Định nghĩa Context và hướng dẫn cho AI để tạo phản hồi phù hợp và chính xác.",
      "history": {
        "title": "Lịch sử System Prompt",
        "clearAll": "Xóa Tất cả",
        "noHistory": "Chưa có lịch sử System Prompt",
        "restore": "Khôi phục",
        "delete": "Xóa",
        "publish": "Đăng lên Community Hub",
        "deleteConfirm": "Bạn có chắc chắn muốn xóa mục lịch sử này không?",
        "clearAllConfirm": "Bạn có chắc chắn muốn xóa toàn bộ lịch sử không? Hành động này không thể hoàn tác.",
        "expand": "Mở rộng"
      }
    },
    "refusal": {
      "title": "Phản hồi từ chối ở chế độ Query",
      "desc-start": "Khi ở chế độ",
      "query": "query",
      "desc-end": ", bạn có thể tùy chỉnh câu phản hồi từ chối khi không tìm thấy Context phù hợp.",
      "tooltip-title": "Tại sao tôi thấy thông báo này?",
      "tooltip-description": "Bạn đang ở chế độ Query, chỉ sử dụng thông tin từ tài liệu của bạn. Hãy chuyển sang chế độ Chat để trò chuyện linh hoạt hơn, hoặc nhấp vào đây để xem tài liệu hướng dẫn về các chế độ chat."
    },
    "no_response": "Model không phản hồi.",
    "agent_session_exited": "Bạn đã kết thúc Agent Session.",
    "token_limit_reached": "Phản hồi đã chạm giới hạn output token tối đa. Hãy tăng giới hạn output token của Model để cho phép câu trả lời dài hơn.",
    "temperature": {
      "title": "LLM Temperature",
      "desc-end": "Giá trị càng cao thì phản hồi càng sáng tạo. Với một số Model, đặt quá cao có thể khiến câu trả lời thiếu mạch lạc. Để trống để dùng mặc định của Provider.",
      "placeholder": "Mặc định của Provider"
    },
    "reasoning_effort": {
      "title": "Reasoning Effort",
      "default": "Mặc định của Provider",
      "cannot_disable": "Model này không thể tắt chế độ Reasoning.",
      "levels": {
        "off": "Tắt (Off)",
        "on": "Bật (On)",
        "minimal": "Tối thiểu (Minimal)",
        "low": "Thấp (Low)",
        "medium": "Trung bình (Medium)",
        "high": "Cao (High)",
        "xhigh": "Rất cao (Extra high)",
        "max": "Tối đa (Max)"
      }
    }
  },
  "vector-workspace": {
    "identifier": "Định danh Vector Database",
    "snippets": {
      "title": "Số Context Snippets Tối đa",
      "description": "Cài đặt này kiểm soát số lượng đoạn Context tối đa được gửi tới LLM cho mỗi lượt Chat hoặc Query.",
      "recommend": "Khuyến nghị: 4"
    },
    "doc": {
      "title": "Ngưỡng tương đồng tài liệu (Similarity Threshold)",
      "description": "Điểm tương đồng (Similarity Score) tối thiểu để một nguồn được coi là liên quan đến cuộc trò chuyện. Số càng cao thì nguồn càng phải khớp sát với nội dung hỏi.",
      "zero": "Không giới hạn",
      "low": "Thấp (Similarity Score ≥ .25)",
      "medium": "Trung bình (Similarity Score ≥ .50)",
      "high": "Cao (Similarity Score ≥ .75)"
    },
    "reset": {
      "reset": "Reset Vector Database",
      "resetting": "Đang xóa vector...",
      "confirm": "Bạn sắp reset Vector Database của Workspace này. Thao tác này sẽ xóa toàn bộ Vector Embedding hiện có.\n\nCác tệp nguồn gốc sẽ không bị ảnh hưởng. Hành động này không thể hoàn tác.",
      "error": "Không thể reset Vector Database của Workspace!",
      "success": "Đã reset Vector Database của Workspace!"
    }
  },
  "agent": {
    "performance-warning": "Hiệu năng của các LLM không hỗ trợ rõ ràng Tool Calling phụ thuộc nhiều vào năng lực và độ chính xác của Model. Một số tính năng có thể bị hạn chế hoặc không hoạt động.",
    "provider": {
      "title": "Workspace Agent LLM Provider",
      "description": "LLM Provider & Model cụ thể sẽ được sử dụng cho @agent của Workspace này."
    },
    "mode": {
      "chat": {
        "title": "Workspace Agent Chat Model",
        "description": "Chat Model cụ thể sẽ được sử dụng cho @agent của Workspace này."
      },
      "title": "Workspace Agent Model",
      "description": "LLM Model cụ thể sẽ được sử dụng cho @agent của Workspace này.",
      "wait": "-- đang chờ danh sách Model --"
    },
    "skill": {
      "rag": {
        "title": "RAG & bộ nhớ dài hạn",
        "description": "Cho phép Agent tận dụng tài liệu cục bộ của bạn để trả lời truy vấn hoặc yêu cầu Agent \"ghi nhớ\" các đoạn nội dung để truy xuất bộ nhớ dài hạn."
      },
      "view": {
        "title": "Xem & tóm tắt tài liệu",
        "description": "Cho phép Agent liệt kê và tóm tắt nội dung các tệp đã được embed trong Workspace."
      },
      "scrape": {
        "title": "Scrape website",
        "description": "Cho phép Agent truy cập và thu thập nội dung từ các website."
      },
      "generate": {
        "title": "Tạo biểu đồ",
        "description": "Cho phép Agent mặc định tạo nhiều loại biểu đồ từ dữ liệu được cung cấp hoặc trong cuộc trò chuyện."
      },
      "generateImage": {
        "title": "Tạo hình ảnh",
        "description": "Cho phép Agent tạo ảnh từ khung chat hoặc chỉnh sửa ảnh đính kèm trong hội thoại bằng Image Generation Provider đã cấu hình.",
        "noProvider": "Chưa có Image Generation Provider nào được thiết lập, nên skill này sẽ lỗi khi Agent sử dụng. Hãy <a>thiết lập Provider</a> trước."
      },
      "web": {
        "title": "Tìm kiếm Web (Web Search)",
        "description": "Cho phép Agent tìm kiếm trên web để trả lời câu hỏi thông qua Web-Search (SERP) Provider."
      },
      "sql": {
        "title": "SQL Connector",
        "description": "Cho phép Agent sử dụng SQL để trả lời câu hỏi bằng cách kết nối tới các SQL Database Provider."
      },
      "scheduledJob": {
        "title": "Tạo Scheduled Jobs",
        "description": "Cho phép Agent tạo các Scheduled Jobs lặp lại từ khung chat (ví dụ: \"mỗi ngày trong tuần lúc 9 giờ sáng tóm tắt hộp thư và gửi email cho tôi\"). Chỉ khả dụng ở chế độ Single-User."
      },
      "filesystem": {
        "title": "Truy cập File System",
        "description": "Cho phép Agent đọc, ghi, tìm kiếm và quản lý tệp trong một thư mục chỉ định. Hỗ trợ chỉnh sửa tệp, duyệt thư mục và tìm kiếm nội dung.",
        "learnMore": "Tìm hiểu thêm về cách sử dụng skill này",
        "configuration": "Cấu hình",
        "readActions": "Thao tác Đọc (Read Actions)",
        "writeActions": "Thao tác Ghi (Write Actions)",
        "warning": "Quyền truy cập File System có thể nguy hiểm vì Agent có thể sửa đổi hoặc xóa tệp. Vui lòng xem kỹ <a>tài liệu hướng dẫn</a> trước khi bật.",
        "skills": {
          "read-text-file": {
            "title": "Đọc tệp",
            "description": "Đọc nội dung của các tệp (text, code, PDF, hình ảnh, v.v.)"
          },
          "read-multiple-files": {
            "title": "Đọc nhiều tệp",
            "description": "Đọc nhiều tệp cùng một lúc"
          },
          "list-directory": {
            "title": "Liệt kê thư mục",
            "description": "Liệt kê các tệp và thư mục con bên trong một thư mục"
          },
          "search-files": {
            "title": "Tìm kiếm tệp",
            "description": "Tìm kiếm tệp theo tên hoặc nội dung"
          },
          "get-file-info": {
            "title": "Lấy thông tin tệp",
            "description": "Lấy Metadata chi tiết của tệp"
          },
          "write-text-file": {
            "title": "Ghi tệp văn bản",
            "description": "Tạo tệp văn bản mới hoặc ghi đè tệp hiện có"
          },
          "edit-file": {
            "title": "Chỉnh sửa tệp",
            "description": "Chỉnh sửa theo từng dòng trên tệp văn bản"
          },
          "create-directory": {
            "title": "Tạo thư mục",
            "description": "Tạo thư mục mới"
          },
          "copy-file": {
            "title": "Sao chép tệp",
            "description": "Sao chép tệp và thư mục"
          },
          "move-file": {
            "title": "Di chuyển/Đổi tên tệp",
            "description": "Di chuyển hoặc đổi tên tệp và thư mục"
          }
        }
      },
      "createFiles": {
        "title": "Tạo Tài liệu (Document Creation)",
        "description": "Cho phép Agent tạo các định dạng tài liệu nhị phân như PowerPoint, Excel, Word và PDF. Có thể tải xuống trực tiếp từ cửa sổ chat.",
        "configuration": "Các định dạng tài liệu hỗ trợ",
        "skills": {
          "create-text-file": {
            "title": "Tệp văn bản",
            "description": "Tạo tệp văn bản với nội dung và phần mở rộng bất kỳ (.txt, .md, .json, .csv, v.v.)"
          },
          "create-pptx": {
            "title": "Bài thuyết trình PowerPoint",
            "description": "Tạo bài thuyết trình PowerPoint mới với slide, tiêu đề và gạch đầu dòng"
          },
          "create-pdf": {
            "title": "Tài liệu PDF",
            "description": "Tạo tài liệu PDF từ Markdown hoặc văn bản thuần với định dạng cơ bản"
          },
          "create-xlsx": {
            "title": "Bảng tính Excel",
            "description": "Tạo tài liệu Excel cho dữ liệu dạng bảng với nhiều sheet và định dạng"
          },
          "create-docx": {
            "title": "Tài liệu Word",
            "description": "Tạo tài liệu Word với định dạng và bố cục cơ bản"
          }
        }
      },
      "gmail": {
        "title": "Gmail",
        "description": "Cho phép Agent tương tác với Gmail - tìm kiếm email, đọc thread, soạn bản nháp, gửi email và quản lý hộp thư đến. <a>Đọc tài liệu hướng dẫn</a>.",
        "multiUserWarning": "Tích hợp Gmail không khả dụng ở chế độ Multi-User vì lý do bảo mật. Vui lòng tắt Multi-User Mode để sử dụng tính năng này.",
        "configuration": "Cấu hình Gmail",
        "deploymentId": "Deployment ID",
        "deploymentIdHelp": "Deployment ID từ ứng dụng web Google Apps Script của bạn",
        "apiKey": "API Key",
        "apiKeyHelp": "API Key bạn đã cấu hình trong bản triển khai Google Apps Script",
        "configurationRequired": "Vui lòng cấu hình Deployment ID và API Key để kích hoạt các Gmail skills.",
        "configured": "Đã cấu hình",
        "searchSkills": "Tìm kiếm skills...",
        "noSkillsFound": "Không có skill nào khớp với tìm kiếm của bạn.",
        "categories": {
          "search": {
            "title": "Tìm kiếm & Đọc Email",
            "description": "Tìm kiếm và đọc email trong hộp thư Gmail của bạn"
          },
          "drafts": {
            "title": "Email Nháp (Drafts)",
            "description": "Tạo, chỉnh sửa và quản lý các email nháp"
          },
          "send": {
            "title": "Gửi & Trả lời Email",
            "description": "Gửi email và trả lời các thread ngay lập tức"
          },
          "threads": {
            "title": "Quản lý Email Threads",
            "description": "Quản lý email threads - đánh dấu đã đọc/chưa đọc, lưu trữ, chuyển vào thùng rác"
          },
          "account": {
            "title": "Thống kê Tích hợp",
            "description": "Xem thống kê hộp thư và thông tin tài khoản"
          }
        },
        "skills": {
          "getInbox": {
            "title": "Lấy hộp thư đến (Get Inbox)",
            "description": "Lấy nhanh các email trong hộp thư đến Gmail"
          },
          "search": {
            "title": "Tìm kiếm Email",
            "description": "Tìm kiếm email bằng cú pháp truy vấn của Gmail"
          },
          "readThread": {
            "title": "Đọc Thread",
            "description": "Đọc toàn bộ chuỗi email theo ID"
          },
          "createDraft": {
            "title": "Tạo Bản nháp",
            "description": "Tạo một email nháp mới"
          },
          "createDraftReply": {
            "title": "Tạo Bản nháp Trả lời",
            "description": "Tạo bản nháp trả lời cho một thread hiện có"
          },
          "updateDraft": {
            "title": "Cập nhật Bản nháp",
            "description": "Cập nhật một email nháp hiện có"
          },
          "getDraft": {
            "title": "Xem Bản nháp",
            "description": "Lấy thông tin chi tiết một bản nháp theo ID"
          },
          "listDrafts": {
            "title": "Danh sách Bản nháp",
            "description": "Liệt kê tất cả các email nháp"
          },
          "deleteDraft": {
            "title": "Xóa Bản nháp",
            "description": "Xóa một email nháp"
          },
          "sendDraft": {
            "title": "Gửi Bản nháp",
            "description": "Gửi một email nháp hiện có"
          },
          "sendEmail": {
            "title": "Gửi Email",
            "description": "Gửi một email ngay lập tức"
          },
          "replyToThread": {
            "title": "Trả lời Thread",
            "description": "Trả lời ngay lập tức vào một email thread"
          },
          "markRead": {
            "title": "Đánh dấu Đã đọc",
            "description": "Đánh dấu một thread là đã đọc"
          },
          "markUnread": {
            "title": "Đánh dấu Chưa đọc",
            "description": "Đánh dấu một thread là chưa đọc"
          },
          "moveToTrash": {
            "title": "Chuyển vào Thùng rác",
            "description": "Chuyển một thread vào thùng rác"
          },
          "moveToArchive": {
            "title": "Lưu trữ (Archive)",
            "description": "Lưu trữ một thread"
          },
          "moveToInbox": {
            "title": "Chuyển về Inbox",
            "description": "Chuyển một thread về hộp thư đến (Inbox)"
          },
          "getMailboxStats": {
            "title": "Thống kê Hộp thư",
            "description": "Xem số email chưa đọc và thống kê hộp thư"
          }
        }
      },
      "googleCalendar": {
        "title": "Google Calendar",
        "description": "Cho phép Agent tương tác với Google Calendar - xem lịch, lấy sự kiện, tạo/cập nhật sự kiện và quản lý RSVP. <a>Đọc tài liệu hướng dẫn</a>.",
        "multiUserWarning": "Tích hợp Google Calendar không khả dụng ở chế độ Multi-User vì lý do bảo mật. Vui lòng tắt Multi-User Mode để sử dụng tính năng này.",
        "configuration": "Cấu hình Google Calendar",
        "deploymentId": "Deployment ID",
        "deploymentIdHelp": "Deployment ID từ ứng dụng web Google Apps Script của bạn",
        "apiKey": "API Key",
        "apiKeyHelp": "API Key bạn đã cấu hình trong bản triển khai Google Apps Script",
        "configurationRequired": "Vui lòng cấu hình Deployment ID và API Key để kích hoạt các Google Calendar skills.",
        "configured": "Đã cấu hình",
        "searchSkills": "Tìm kiếm skills...",
        "noSkillsFound": "Không có skill nào khớp với tìm kiếm của bạn.",
        "categories": {
          "calendars": {
            "title": "Lịch (Calendars)",
            "description": "Xem và quản lý các lịch Google Calendar của bạn"
          },
          "readEvents": {
            "title": "Đọc Sự kiện",
            "description": "Xem và tìm kiếm các sự kiện trên lịch"
          },
          "writeEvents": {
            "title": "Tạo & Cập nhật Sự kiện",
            "description": "Tạo sự kiện mới và chỉnh sửa sự kiện hiện có"
          },
          "rsvp": {
            "title": "Quản lý RSVP",
            "description": "Quản lý trạng thái phản hồi tham dự sự kiện của bạn"
          }
        },
        "skills": {
          "listCalendars": {
            "title": "Danh sách Lịch",
            "description": "Liệt kê tất cả các lịch bạn sở hữu hoặc đang đăng ký"
          },
          "getCalendar": {
            "title": "Xem Chi tiết Lịch",
            "description": "Lấy thông tin chi tiết về một lịch cụ thể"
          },
          "getEvent": {
            "title": "Xem Sự kiện",
            "description": "Lấy thông tin chi tiết về một sự kiện cụ thể"
          },
          "getEventsForDay": {
            "title": "Sự kiện theo Ngày",
            "description": "Lấy tất cả sự kiện được lên lịch cho một ngày cụ thể"
          },
          "getEvents": {
            "title": "Sự kiện (Khoảng thời gian)",
            "description": "Lấy các sự kiện trong một khoảng ngày tùy chỉnh"
          },
          "getUpcomingEvents": {
            "title": "Sự kiện Sắp tới",
            "description": "Lấy sự kiện hôm nay, tuần này hoặc tháng này bằng từ khóa đơn giản"
          },
          "quickAdd": {
            "title": "Thêm nhanh Sự kiện",
            "description": "Tạo sự kiện từ ngôn ngữ tự nhiên (ví dụ: 'Họp ngày mai lúc 3 giờ chiều')"
          },
          "createEvent": {
            "title": "Tạo Sự kiện",
            "description": "Tạo sự kiện mới với đầy đủ thuộc tính tùy chỉnh"
          },
          "updateEvent": {
            "title": "Cập nhật Sự kiện",
            "description": "Cập nhật một sự kiện hiện có trên lịch"
          },
          "setMyStatus": {
            "title": "Đặt Trạng thái RSVP",
            "description": "Chấp nhận, từ chối hoặc phản hồi tạm thời sự kiện"
          }
        }
      },
      "outlook": {
        "title": "Outlook",
        "description": "Cho phép Agent tương tác với Microsoft Outlook - tìm kiếm email, đọc thread, soạn bản nháp, gửi email và quản lý hộp thư qua Microsoft Graph API. <a>Đọc tài liệu hướng dẫn</a>.",
        "multiUserWarning": "Tích hợp Outlook không khả dụng ở chế độ Multi-User vì lý do bảo mật. Vui lòng tắt Multi-User Mode để sử dụng tính năng này.",
        "configuration": "Cấu hình Outlook",
        "authType": "Loại Tài khoản",
        "authTypeHelp": "Chọn loại tài khoản Microsoft được phép xác thực. 'Tất cả tài khoản' hỗ trợ cả tài khoản cá nhân và công việc/trường học. 'Chỉ cá nhân' giới hạn ở tài khoản Microsoft cá nhân. 'Chỉ tổ chức' giới hạn ở tài khoản công việc/trường học từ một Azure AD tenant cụ thể.",
        "authTypeCommon": "Tất cả tài khoản (cá nhân & công việc/trường học)",
        "authTypeConsumers": "Chỉ tài khoản Microsoft cá nhân",
        "authTypeOrganization": "Chỉ tài khoản tổ chức (yêu cầu Tenant ID)",
        "clientId": "Application (Client) ID",
        "clientIdHelp": "Application (Client) ID từ bản đăng ký ứng dụng Azure AD của bạn",
        "tenantId": "Directory (Tenant) ID",
        "tenantIdHelp": "Directory (Tenant) ID từ bản đăng ký ứng dụng Azure AD của bạn. Chỉ bắt buộc khi xác thực riêng cho tổ chức.",
        "clientSecret": "Client Secret",
        "clientSecretHelp": "Giá trị Client Secret từ bản đăng ký ứng dụng Azure AD của bạn",
        "configurationRequired": "Vui lòng cấu hình Client ID và Client Secret để kích hoạt các Outlook skills.",
        "authRequired": "Hãy lưu thông tin xác thực trước, sau đó xác thực với Microsoft để hoàn tất thiết lập.",
        "authenticateWithMicrosoft": "Xác thực với Microsoft",
        "authenticated": "Đã xác thực thành công với Microsoft Outlook.",
        "revokeAccess": "Thu hồi quyền truy cập",
        "configured": "Đã cấu hình",
        "searchSkills": "Tìm kiếm skills...",
        "noSkillsFound": "Không có skill nào khớp với tìm kiếm của bạn.",
        "categories": {
          "search": {
            "title": "Tìm kiếm & Đọc Email",
            "description": "Tìm kiếm và đọc email trong hộp thư Outlook của bạn"
          },
          "drafts": {
            "title": "Email Nháp (Drafts)",
            "description": "Tạo, chỉnh sửa và quản lý các email nháp"
          },
          "send": {
            "title": "Gửi Email",
            "description": "Gửi email mới hoặc trả lời tin nhắn ngay lập tức"
          },
          "account": {
            "title": "Thống kê Tích hợp",
            "description": "Xem thống kê hộp thư và thông tin tài khoản"
          }
        },
        "skills": {
          "getInbox": {
            "title": "Lấy hộp thư đến (Get Inbox)",
            "description": "Lấy các email gần đây từ hộp thư Outlook của bạn"
          },
          "search": {
            "title": "Tìm kiếm Email",
            "description": "Tìm kiếm email bằng cú pháp Microsoft Search"
          },
          "readThread": {
            "title": "Đọc Cuộc hội thoại",
            "description": "Đọc toàn bộ chuỗi hội thoại email"
          },
          "createDraft": {
            "title": "Tạo Bản nháp",
            "description": "Tạo một email nháp mới hoặc bản nháp trả lời tin nhắn hiện có"
          },
          "updateDraft": {
            "title": "Cập nhật Bản nháp",
            "description": "Cập nhật một email nháp hiện có"
          },
          "listDrafts": {
            "title": "Danh sách Bản nháp",
            "description": "Liệt kê tất cả các email nháp"
          },
          "deleteDraft": {
            "title": "Xóa Bản nháp",
            "description": "Xóa một email nháp"
          },
          "sendDraft": {
            "title": "Gửi Bản nháp",
            "description": "Gửi một email nháp hiện có"
          },
          "sendEmail": {
            "title": "Gửi Email",
            "description": "Gửi email mới hoặc trả lời tin nhắn ngay lập tức"
          },
          "getMailboxStats": {
            "title": "Thống kê Hộp thư",
            "description": "Xem số lượng thư mục và thống kê hộp thư"
          }
        }
      }
    },
    "mcp": {
      "title": "MCP Servers",
      "loading-from-config": "Đang tải MCP Servers từ tệp cấu hình",
      "learn-more": "Tìm hiểu thêm về MCP Servers.",
      "no-servers-found": "Không tìm thấy MCP Server nào",
      "tool-warning": "Để đạt hiệu năng tốt nhất, hãy cân nhắc tắt các tool không cần thiết để tiết kiệm Context.",
      "tools-enabled": "tools đang bật",
      "stop-server": "Dừng MCP Server",
      "start-server": "Khởi động MCP Server",
      "delete-server": "Xóa MCP Server",
      "tool-count-warning": "MCP Server này đang có <b>{{count}} tools được bật</b> và sẽ tiêu tốn Context trong mọi cuộc trò chuyện.<br />Hãy cân nhắc tắt các tool không cần thiết để tiết kiệm Context.",
      "startup-command": "Lệnh khởi động (Startup Command)",
      "command": "Command",
      "arguments": "Arguments",
      "not-running-warning": "MCP Server này hiện không chạy — có thể đã bị dừng hoặc gặp lỗi khi khởi động.",
      "tool-call-arguments": "Tool call arguments"
    },
    "settings": {
      "title": "Cài đặt Agent Skill",
      "max-tool-calls": {
        "title": "Số Tool Calls tối đa mỗi phản hồi",
        "description": "Số lượng tool tối đa mà Agent có thể gọi liên tiếp để tạo ra một phản hồi, giúp tránh việc gọi tool mất kiểm soát và lặp vô hạn."
      },
      "intelligent-skill-selection": {
        "title": "Intelligent Skill Selection",
        "description": "Bật không giới hạn tools và giảm lượng Token tiêu thụ tới 80% mỗi truy vấn — AnythingLLM tự động chọn đúng skills cho từng Prompt.",
        "max-tools": {
          "title": "Số Tools tối đa (Max Tools)",
          "description": "Số lượng tools tối đa được chọn cho mỗi truy vấn. Nên đặt giá trị cao hơn cho các Model có Context Window lớn."
        }
      },
      "clarifying-questions": {
        "title": "Cho phép Agent hỏi lại để làm rõ",
        "beta-badge": "BETA",
        "description": "Khi bật, Agent có thể tạm dừng để đặt các câu hỏi ngắn nhằm làm rõ nếu Prompt của bạn còn mơ hồ.",
        "max-per-turn": {
          "title": "Số câu hỏi tối đa mỗi lượt",
          "description": "Số lượng câu hỏi làm rõ tối đa mà Agent được phép hỏi trong một lượt khảo sát."
        }
      }
    }
  },
  "recorded": {
    "title": "Workspace Chats",
    "description": "Danh sách toàn bộ các cuộc trò chuyện và tin nhắn đã được ghi lại của người dùng, sắp xếp theo ngày tạo.",
    "export": "Xuất dữ liệu (Export)",
    "table": {
      "id": "ID",
      "by": "Gửi bởi",
      "workspace": "Workspace",
      "prompt": "Prompt",
      "response": "Phản hồi",
      "at": "Thời gian gửi"
    }
  },
  "customization": {
    "interface": {
      "title": "Tùy chọn Giao diện",
      "description": "Thiết lập tùy chọn giao diện người dùng cho AnythingLLM."
    },
    "branding": {
      "title": "Branding & Whitelabeling",
      "description": "Tùy biến thương hiệu (White-label) cho Instance AnythingLLM của bạn.",
      "tabs": {
        "identity": "Nhận diện",
        "colors": "Màu sắc",
        "sidebar": "Sidebar",
        "browser": "Trình duyệt"
      }
    },
    "chat": {
      "title": "Chat",
      "description": "Thiết lập các tùy chọn trò chuyện cho AnythingLLM.",
      "auto_submit": {
        "title": "Tự động gửi giọng nói (Auto-Submit Speech Input)",
        "description": "Tự động gửi nội dung giọng nói sau một khoảng thời gian im lặng"
      },
      "auto_speak": {
        "title": "Tự động đọc phản hồi (Auto-Speak)",
        "description": "Tự động đọc thành tiếng các phản hồi từ AI"
      },
      "spellcheck": {
        "title": "Bật kiểm tra chính tả (Spellcheck)",
        "description": "Bật hoặc tắt kiểm tra chính tả trong ô nhập tin nhắn"
      }
    },
    "items": {
      "theme": {
        "title": "Theme",
        "description": "Chọn bảng màu giao diện bạn muốn dùng cho ứng dụng."
      },
      "palette": {
        "title": "Bảng màu (Color Palette)",
        "description": "Chọn một bảng màu. Áp dụng cho cả chế độ sáng (Light) và tối (Dark).",
        "enforced": "Admin đã khóa cứng bảng màu cho Instance này.",
        "default-badge": "Mặc định"
      },
      "instance-palettes": {
        "title": "Bảng màu (Color Palettes)",
        "description": "Nhấp vào một bảng màu để đặt làm mặc định cho mọi người trên Instance này. Bảng màu tùy chỉnh gồm màu chính (Main color) phủ tông nền, Sidebar, nội dung và màu nhấn (Accent) cho nút bấm và liên kết.",
        "new": "Bảng màu mới",
        "edit": "Sửa bảng màu",
        "delete": "Xóa bảng màu",
        "name": "Tên bảng màu",
        "name-required": "Hãy đặt tên cho bảng màu.",
        "colors": {
          "main": "Màu chính (Main)",
          "accent": "Màu nhấn (Accent)"
        },
        "preview-note": "Thay đổi được xem trước trên toàn ứng dụng và sẽ được lưu khi bạn nhấn Xong.",
        "done": "Xong",
        "cancel": "Hủy",
        "enforce": "Bắt buộc dùng bảng màu mặc định",
        "enforce-description": "Mọi người trên Instance này đều dùng bảng màu mặc định và không thể tự thay đổi.",
        "save-failed": "Không thể lưu bảng màu: {{error}}"
      },
      "show-scrollbar": {
        "title": "Hiển thị Scrollbar",
        "description": "Bật hoặc tắt thanh cuộn (Scrollbar) trong cửa sổ chat."
      },
      "disable-auto-scroll": {
        "title": "Tắt tự động cuộn (Auto-Scroll)",
        "description": "Tắt tính năng tự động cuộn xuống cuối đoạn chat khi có tin nhắn mới."
      },
      "support-email": {
        "title": "Email Hỗ trợ",
        "description": "Thiết lập địa chỉ email hỗ trợ hiển thị cho người dùng khi họ cần trợ giúp."
      },
      "app-name": {
        "title": "Tên ứng dụng",
        "description": "Đặt tên hiển thị trên trang đăng nhập cho tất cả người dùng."
      },
      "display-language": {
        "title": "Ngôn ngữ Hiển thị",
        "description": "Chọn ngôn ngữ ưu tiên để hiển thị giao diện AnythingLLM (khi có bản dịch hỗ trợ)."
      },
      "logo": {
        "title": "Logo Thương hiệu",
        "description": "Tải lên logo tùy chỉnh để hiển thị trên mọi trang.",
        "add": "Thêm logo tùy chỉnh",
        "recommended": "Kích thước khuyến nghị: 800 x 200",
        "remove": "Xóa",
        "replace": "Thay thế"
      },
      "browser-appearance": {
        "title": "Hiển thị Trình duyệt",
        "description": "Tùy chỉnh giao diện tab trình duyệt và tiêu đề khi mở ứng dụng.",
        "tab": {
          "title": "Tiêu đề (Title)",
          "description": "Đặt tiêu đề tab tùy chỉnh khi mở ứng dụng trên trình duyệt."
        },
        "favicon": {
          "title": "Favicon",
          "description": "Sử dụng Favicon tùy chỉnh cho tab trình duyệt."
        }
      },
      "sidebar-footer": {
        "title": "Mục Chân trang Sidebar",
        "description": "Tùy chỉnh các biểu tượng liên kết hiển thị ở phía dưới Sidebar.",
        "icon": "Icon",
        "link": "Link"
      },
      "render-html": {
        "title": "Render HTML trong Chat",
        "description": "Render nội dung HTML trong câu trả lời của trợ lý AI.\nĐiều này giúp phản hồi hiển thị trực quan hơn nhưng cũng tiềm ẩn rủi ro bảo mật."
      }
    }
  },
  "api": {
    "title": "API Keys",
    "description": "API Keys cho phép người sở hữu truy cập và quản lý Instance AnythingLLM này thông qua lập trình.",
    "link": "Đọc tài liệu API",
    "generate": "Tạo API Key Mới",
    "empty": "Chưa có API Key nào",
    "actions": "Thao tác",
    "messages": {
      "error": "Lỗi: {{error}}"
    },
    "modal": {
      "title": "Tạo API Key mới",
      "cancel": "Hủy",
      "close": "Đóng",
      "create": "Tạo API Key",
      "helper": "Sau khi tạo, API Key có thể dùng để truy cập và cấu hình Instance AnythingLLM này qua API.",
      "name": {
        "label": "Tên",
        "placeholder": "Tích hợp Production",
        "helper": "Tùy chọn. Đặt tên dễ nhớ để bạn phân biệt khóa này sau này."
      }
    },
    "row": {
      "copy": "Sao chép API Key",
      "copied": "Đã sao chép",
      "unnamed": "--",
      "deleteConfirm": "Bạn có chắc chắn muốn vô hiệu hóa API Key này không?\nSau khi thực hiện, khóa sẽ không thể sử dụng được nữa.\n\nHành động này không thể hoàn tác."
    },
    "table": {
      "name": "Tên",
      "key": "API Key",
      "by": "Tạo bởi",
      "created": "Ngày tạo"
    }
  },
  "llm": {
    "title": "Tùy chọn LLM",
    "description": "Thông tin xác thực và cấu hình cho LLM Chat & Embedding Provider ưu tiên của bạn. Các khóa này cần chính xác và còn hiệu lực, nếu không AnythingLLM sẽ không thể hoạt động đúng.",
    "provider": "LLM Provider",
    "providers": {
      "azure_openai": {
        "azure_service_endpoint": "Azure Service Endpoint",
        "api_key": "API Key",
        "chat_deployment_name": "Chat Deployment Name",
        "chat_model_token_limit": "Giới hạn Token của Chat Model",
        "model_type": "Loại Model",
        "model_type_tooltip": "Nếu Deployment của bạn dùng Reasoning Model (o1, o1-mini, o3-mini, v.v.), hãy đặt thành “Reasoning”. Nếu không, các yêu cầu chat có thể bị lỗi.",
        "default": "Default",
        "reasoning": "Reasoning",
        "agent_api": "Agent API",
        "agent_api_tooltip": "API dùng cho các lệnh gọi Agent. Giữ Chat Completions trừ khi Deployment của bạn yêu cầu Responses API (ví dụ: GPT-6 kèm tools). Không phải Model hay region nào cũng hỗ trợ Responses API.",
        "chat_completions": "Chat Completions",
        "responses": "Responses API"
      },
      "agent_cli": {
        "title": "Import AI Agent CLI",
        "detecting": "Đang kiểm tra...",
        "redetect": "Quét lại CLI",
        "agy_description": "Phiên stream-json liên tục, hỗ trợ điều chỉnh Reasoning Effort & tự động phát hiện Model.",
        "agy_install_hint": "Hãy cài Antigravity CLI và chạy `agy` trong terminal để đăng nhập.",
        "codex_description": "Chế độ headless `codex exec --json` với read-only sandbox.",
        "codex_install_hint": "Hãy cài `@openai/codex` và đăng nhập qua `codex login`.",
        "installed": "Đã cài đặt",
        "not_found": "Không tìm thấy",
        "checking": "Đang kiểm tra...",
        "chat_model": "Chọn Chat Model",
        "loading": "Đang tải...",
        "refresh": "Làm mới",
        "default_model": "Mặc định (Model mặc định của {{cliType}})",
        "model_placeholder": "Để trống để dùng mặc định của {{cliType}}",
        "load_models_error": "Không thể tải danh sách Model từ CLI.",
        "reasoning_effort": "Reasoning Effort",
        "effort_auto": "Auto (Mặc định của Model)",
        "effort_low": "Thấp (Low)",
        "effort_medium": "Trung bình (Medium)",
        "effort_high": "Cao (High)",
        "effort_xhigh": "Rất cao (XHigh)",
        "effort_max": "Tối đa (Max)",
        "show_advanced": "Hiện cài đặt CLI nâng cao",
        "hide_advanced": "Ẩn cài đặt CLI nâng cao",
        "custom_path": "Đường dẫn CLI Binary tùy chỉnh (Tùy chọn)",
        "custom_path_help": "Để trống để tự động phát hiện từ PATH và các thư mục cài đặt tiêu chuẩn.",
        "timeout_seconds": "Timeout (giây)",
        "context_window_limit": "Giới hạn Context Window"
      }
    }
  },
  "model-router": {
    "title": "Model Routers",
    "description": "Model Router cho phép bạn định nghĩa các quy tắc (rules) để tự động điều hướng tin nhắn chat đến các LLM Provider và Model khác nhau dựa trên điều kiện.",
    "table": {
      "name": "Tên",
      "fallback": "Fallback",
      "rules": "Rules",
      "workspaces": "Workspaces"
    },
    "no-routers": "Chưa có Model Router nào",
    "empty-description": "Chưa có Model Router nào được cấu hình. Hãy tạo một Router để bắt đầu.",
    "new-router-button": "Tạo Router Mới",
    "delete-confirm": "Bạn có chắc chắn muốn xóa Router \"{{name}}\"?\nThao tác này sẽ xóa toàn bộ rules của nó và hủy liên kết khỏi mọi Workspace đang dùng.\n\nHành động này không thể hoàn tác.",
    "toast-deleted": "Đã xóa Router",
    "toast-delete-failed": "Không thể xóa Router: {{error}}",
    "new-router": {
      "title": "Tạo Model Router Mới",
      "name": "Tên",
      "name-placeholder": "ví dụ: Cost Optimizer",
      "description": "Mô tả",
      "description-placeholder": "Mô tả tùy chọn",
      "fallback-label": "Provider & Model Chính (Fallback)",
      "fallback-description": "Được dùng khi không có rule điều hướng nào khớp. Cũng được dùng để đánh giá các rule phân loại bằng LLM.",
      "cooldown-label": "Cache Cooldown (giây)",
      "cooldown-help": "Thời gian quyết định điều hướng được lưu Cache trước khi đánh giá lại rules. Đặt 0 để tắt Cache.",
      "name-required": "Vui lòng nhập tên.",
      "fallback-required": "Bắt buộc chọn Provider và Model chính.",
      "cancel": "Hủy",
      "create": "Tạo Router"
    },
    "edit-router": {
      "back-to-routers": "Quay lại Model Routers",
      "title": "Chỉnh sửa Router: {{name}}",
      "save": "Lưu thay đổi",
      "toast-update-failed": "Không thể cập nhật Router"
    },
    "rules": {
      "title": "Routing Rules",
      "title-with-name": "Rules của Router: {{name}}",
      "description": "Định nghĩa các quy tắc quyết định khi nào và cách tin nhắn chat được điều hướng tới các Provider và Model cụ thể.",
      "add-rule": "Thêm Rule",
      "delete-confirm": "Xóa rule \"{{title}}\"?",
      "toast-delete-failed": "Không thể xóa rule",
      "toast-reorder-failed": "Không thể sắp xếp lại thứ tự rules",
      "no-rules": "Chưa có rule nào",
      "empty-description": "Thêm một rule để bắt đầu điều hướng tin nhắn chat đến các Provider và Model cụ thể.",
      "new-rule-button": "Tạo Rule Mới",
      "calculated-section-label": "Calculated rules — được đánh giá trước, theo thứ tự ưu tiên",
      "llm-section-label": "LLM rules — được đánh giá theo batch nếu không có Calculated rule nào khớp",
      "llm-rule-body": "Khớp với <desc>\"{{description}}\"</desc> thì điều hướng đến <route>{{route}}</route>",
      "calculated-no-conditions": "Không có điều kiện — điều hướng đến <route>{{route}}</route>",
      "calculated-single-condition": "Nếu <prop>{{property}}</prop> {{comparator}} <val>\"{{value}}\"</val> thì điều hướng đến <route>{{route}}</route>",
      "calculated-multi-condition": "Nếu {{quantifier}} trong <cond>{{conditions}}</cond> thỏa mãn thì điều hướng đến <route>{{route}}</route>",
      "comparator-contains": "chứa",
      "comparator-matches": "khớp với",
      "comparator-between": "nằm trong khoảng",
      "badge-llm": "LLM",
      "badge-calculated": "Calculated",
      "aria-drag-to-reorder": "Kéo để sắp xếp lại",
      "aria-edit-rule": "Chỉnh sửa rule",
      "aria-delete-rule": "Xóa rule",
      "quantifier-any": "BẤT KỲ",
      "quantifier-all": "TẤT CẢ"
    },
    "rule-form": {
      "title-label": "Tiêu đề",
      "rule-type": "Loại Rule",
      "property-label": "Thuộc tính (Property)",
      "property-select": "Chọn",
      "comparator-label": "Phép so sánh (Comparator)",
      "comparator-select": "Chọn",
      "value-label": "Giá trị (Value)",
      "add-condition": "Thêm điều kiện",
      "remove-condition": "Xóa điều kiện",
      "conditions-incomplete": "Điều kiện {{index}} chưa hoàn chỉnh — hãy điền đầy đủ thuộc tính, phép so sánh và giá trị.",
      "match-description-label": "Mô tả điều kiện khớp (Match Description)",
      "match-description-placeholder": "ví dụ: Người dùng hỏi về chủ đề pháp lý, hợp đồng hoặc tuân thủ quy định",
      "match-description-help": "Mô tả tình huống bạn muốn rule này được kích hoạt. LLM sẽ đánh giá mô tả này để quyết định có áp dụng hay không.",
      "route-to-label": "Điều hướng đến Provider & Model",
      "route-to-description": "Khi rule này khớp, sử dụng Provider/Model này",
      "cancel": "Hủy",
      "saving": "Đang lưu...",
      "update-rule": "Cập nhật Rule",
      "create-rule": "Tạo Rule",
      "title-required": "Vui lòng nhập tiêu đề",
      "toast-save-failed": "Không thể lưu rule",
      "type-calculated-label": "Calculated",
      "type-calculated-description": "So khớp dựa trên thuộc tính tin nhắn như nội dung, số Token hoặc giờ trong ngày.",
      "type-llm-label": "LLM Classified",
      "type-llm-description": "Dùng LLM để phân loại tin nhắn dựa trên mô tả bạn cung cấp.",
      "prop-prompt-content": "Nội dung Prompt",
      "prop-token-count": "Số lượng Token hội thoại",
      "prop-message-count": "Số lượng tin nhắn hội thoại",
      "prop-current-hour": "Giờ hiện tại (0-23)",
      "prop-has-image": "Có đính kèm hình ảnh",
      "cmp-contains": "chứa (contains)",
      "cmp-matches-regex": "khớp (regex)",
      "cmp-equals": "bằng (equals)",
      "cmp-not-equals": "khác (not equals)",
      "cmp-greater-than": "lớn hơn (>)",
      "cmp-greater-than-or-equal": "lớn hơn hoặc bằng (≥)",
      "cmp-less-than": "nhỏ hơn (<)",
      "cmp-less-than-or-equal": "nhỏ hơn hoặc bằng (≤)",
      "cmp-between": "trong khoảng (bao gồm 2 đầu)",
      "placeholder-between-hour": "ví dụ: 9,17 (từ 9h sáng đến 5h chiều)",
      "placeholder-between-numeric": "ví dụ: 10,50",
      "placeholder-hour": "ví dụ: 18 (0-23)",
      "placeholder-message-count": "ví dụ: 10",
      "placeholder-numeric": "ví dụ: 4000",
      "placeholder-contains": "ví dụ: code, python, rust",
      "placeholder-matches": "ví dụ: /\\bpython\\b/i",
      "placeholder-default": "ví dụ: code",
      "help-contains": "Danh sách phân tách bằng dấu phẩy — khớp nếu Prompt chứa bất kỳ giá trị nào (không phân biệt hoa/thường).",
      "help-matches": "Biểu thức Regex. Dùng /pattern/flags để tùy chỉnh phân biệt hoa/thường (mặc định không phân biệt).",
      "bool-true": "Đúng (True)",
      "bool-false": "Sai (False)"
    },
    "provider-picker": {
      "select-provider": "Chọn Provider",
      "setup-required": "(cần thiết lập)",
      "loading-models": "Đang tải danh sách Model...",
      "select-model": "Chọn Model",
      "enter-model": "Nhập tên Model",
      "select-provider-first": "Hãy chọn một Provider trước",
      "configure-to-continue": "Cấu hình {{name}} để tiếp tục",
      "configure-provider": "Cấu hình {{name}}",
      "setup-credentials": "Nhập thông tin xác thực cần thiết để dùng {{name}} làm đích điều hướng.",
      "cancel": "Hủy",
      "save-settings": "Lưu cài đặt",
      "toast-save-failed": "Không thể lưu cài đặt: {{error}}"
    },
    "router-selection": {
      "loading-routers": "Đang tải các Router tùy chỉnh...",
      "no-routers-prefix-settings": "Chưa có Model Router nào được cấu hình.",
      "no-routers-prefix-workspace": "Chưa có Model Router nào được cấu hình.",
      "no-routers-link": "Tạo mới trong cài đặt Model Router",
      "model-router-label": "Model Router",
      "select-router": "Chọn một Router",
      "select-description": "Chọn Router sẽ sử dụng cho Workspace này.",
      "no-routers-chat": "Chưa có Router nào. Hãy tạo trong Settings > AI Providers > Model Router.",
      "rule-count": "({{count}} rules)"
    },
    "metrics": {
      "model-router-default": "Model Router"
    },
    "chat": {
      "select-router-error": "Vui lòng chọn một Router",
      "invalid-model": "Lựa chọn Model không hợp lệ",
      "routed-to": "Đã điều hướng tới <route>{{model}}</route>",
      "routed-to-rule": "Đã điều hướng tới <route>{{model}}</route> qua rule <rule>{{ruleTitle}}</rule>"
    }
  },
  "transcription": {
    "title": "Tùy chọn Transcription Model",
    "description": "Thông tin xác thực và cài đặt cho Transcription Model Provider ưu tiên của bạn. Các khóa này cần chính xác và còn hiệu lực để xử lý tệp media và âm thanh.",
    "provider": "Transcription Provider",
    "warn-start": "Sử dụng Whisper Model cục bộ trên máy có RAM hoặc CPU hạn chế có thể làm AnythingLLM bị đứng khi xử lý tệp media.",
    "warn-recommend": "Chúng tôi khuyến nghị tối thiểu 2GB RAM và chỉ tải lên tệp <10Mb.",
    "warn-end": "Model tích hợp sẵn sẽ tự động tải xuống ở lần sử dụng đầu tiên."
  },
  "embedding": {
    "title": "Tùy chọn Embedding",
    "desc-start": "Khi dùng một LLM không hỗ trợ sẵn Embedding Engine, bạn cần cấu hình thêm thông tin xác thực cho dịch vụ Embedding văn bản.",
    "desc-end": "Embedding là quá trình chuyển văn bản thành các Vector. Cấu hình này cần thiết để chuyển tệp và Prompt của bạn sang định dạng mà AnythingLLM xử lý được.",
    "provider": {
      "title": "Embedding Provider"
    }
  },
  "imageGeneration": {
    "title": "Tùy chọn Image Generation",
    "description": "Cấu hình Provider dùng để tạo ảnh từ lệnh chat /img.",
    "provider": "Image Generation Provider",
    "card": {
      "failed-to-load": "Không thể tải hình ảnh",
      "alt-text": "Hình ảnh đã tạo",
      "edit": "Chỉnh sửa",
      "download": "Tải xuống"
    },
    "pending": {
      "heading": "Đang tạo hình ảnh của bạn…",
      "description": "Quá trình này có thể mất một chút thời gian. Ảnh sẽ xuất hiện ngay khi hoàn tất.",
      "aborted": "Đã hủy tạo hình ảnh"
    }
  },
  "text": {
    "title": "Tùy chọn Text Splitting & Chunking",
    "desc-start": "Đôi khi bạn muốn thay đổi cách mặc định để chia nhỏ (Split & Chunk) tài liệu mới trước khi đưa vào Vector Database.",
    "desc-end": "Bạn chỉ nên sửa cài đặt này nếu hiểu rõ cơ chế hoạt động của Text Splitting và các ảnh hưởng đi kèm.",
    "size": {
      "title": "Kích thước Chunk (Text Chunk Size)",
      "description": "Số ký tự tối đa có thể nằm trong một Vector đơn lẻ.",
      "recommend": "Độ dài tối đa của Embed Model là"
    },
    "overlap": {
      "title": "Độ chồng lấp Chunk (Text Chunk Overlap)",
      "description": "Số ký tự chồng lấp tối đa giữa hai Text Chunk liền kề trong quá trình Chunking."
    }
  },
  "vector": {
    "title": "Vector Database",
    "description": "Thông tin xác thực và cấu hình vận hành cho Instance AnythingLLM của bạn. Hãy đảm bảo các khóa này luôn chính xác và còn hiệu lực.",
    "provider": {
      "title": "Vector Database Provider",
      "description": "Không cần cấu hình thêm cho LanceDB."
    }
  },
  "embeddable": {
    "title": "Embeddable Chat Widgets",
    "description": "Chat Widget nhúng là giao diện chat công khai gắn với một Workspace duy nhất, cho phép bạn xây dựng Workspace và nhúng lên website của mình.",
    "create": "Tạo Chat Embed",
    "table": {
      "workspace": "Workspace",
      "chats": "Số lượt Chat",
      "active": "Active Domains",
      "created": "Ngày tạo"
    }
  },
  "embed-chats": {
    "title": "Lịch sử Embed Chat",
    "export": "Xuất dữ liệu (Export)",
    "description": "Danh sách toàn bộ cuộc trò chuyện và tin nhắn được ghi lại từ các Chat Embed bạn đã xuất bản.",
    "table": {
      "embed": "Embed",
      "sender": "Người gửi",
      "message": "Tin nhắn",
      "response": "Phản hồi",
      "at": "Thời gian gửi"
    }
  },
  "telegram": {
    "title": "Telegram Bot",
    "description": "Kết nối Instance AnythingLLM của bạn với Telegram để có thể chat với các Workspace từ mọi thiết bị.",
    "setup": {
      "step1": {
        "title": "Bước 1: Tạo Telegram Bot của bạn",
        "description": "Mở @BotFather trên Telegram, gửi lệnh <code>/newbot</code> tới <code>@BotFather</code>, làm theo hướng dẫn và sao chép API Token.",
        "open-botfather": "Mở BotFather",
        "instruction-1": "1. Mở liên kết hoặc quét mã QR",
        "instruction-2": "2. Gửi <code>/newbot</code> tới <code>@BotFather</code>",
        "instruction-3": "3. Chọn tên hiển thị và username cho Bot của bạn",
        "instruction-4": "4. Sao chép API Token mà bạn nhận được"
      },
      "step2": {
        "title": "Bước 2: Kết nối Bot của bạn",
        "description": "Dán API Token bạn nhận được từ @BotFather để kết nối Bot.",
        "bot-token": "Bot Token",
        "connecting": "Đang kết nối...",
        "connect-bot": "Kết nối Bot"
      },
      "security": {
        "title": "Cài đặt Bảo mật Khuyến nghị",
        "description": "Để tăng cường bảo mật, hãy cấu hình các tùy chọn sau trong @BotFather.",
        "disable-groups": "— Ngăn không cho thêm Bot vào các group chat",
        "disable-inline": "— Ngăn không cho dùng Bot trong inline search",
        "obscure-username": "Đặt username Bot khó đoán để hạn chế người lạ tìm thấy"
      },
      "toast-enter-token": "Vui lòng nhập Bot Token.",
      "toast-connect-failed": "Không thể kết nối Bot."
    },
    "connected": {
      "status": "Đã kết nối",
      "status-disconnected": "Đã ngắt kết nối — Token có thể đã hết hạn hoặc không hợp lệ",
      "placeholder-token": "Dán Bot Token mới...",
      "reconnect": "Kết nối lại",
      "workspace": "Workspace",
      "bot-link": "Link Bot",
      "voice-response": "Phản hồi bằng giọng nói",
      "disconnecting": "Đang ngắt kết nối...",
      "disconnect": "Ngắt kết nối",
      "voice-text-only": "Chỉ văn bản (Text only)",
      "voice-mirror": "Mirror (trả lời bằng voice khi người dùng gửi voice)",
      "voice-always": "Always voice (luôn gửi kèm audio trong mọi phản hồi)",
      "toast-disconnect-failed": "Không thể ngắt kết nối Bot.",
      "toast-reconnect-failed": "Không thể kết nối lại Bot.",
      "toast-voice-failed": "Không thể cập nhật chế độ giọng nói.",
      "toast-approve-failed": "Không thể phê duyệt người dùng.",
      "toast-deny-failed": "Không thể từ chối người dùng.",
      "toast-revoke-failed": "Không thể thu hồi quyền người dùng."
    },
    "users": {
      "pending-description": "Người dùng đang chờ xác minh. Hãy đối chiếu mã ghép nối (Pairing Code) hiển thị tại đây với mã trên Telegram của họ.",
      "unknown": "Không xác định"
    }
  },
  "security": {
    "title": "Bảo mật",
    "multiuser": {
      "title": "Multi-User Mode",
      "description": "Thiết lập Instance để hỗ trợ nhiều thành viên bằng cách bật Multi-User Mode.",
      "enable": {
        "is-enable": "Multi-User Mode đang được bật",
        "enable": "Bật Multi-User Mode",
        "description": "Mặc định bạn sẽ là Admin duy nhất. Admin sẽ cần tạo tài khoản cho tất cả User hoặc Admin mới. Không được làm mất mật khẩu vì chỉ Admin mới có quyền đặt lại mật khẩu.",
        "username": "Username tài khoản Admin",
        "password": "Mật khẩu tài khoản Admin"
      }
    },
    "password": {
      "title": "Bảo vệ bằng Mật khẩu",
      "description": "Bảo vệ Instance AnythingLLM của bạn bằng mật khẩu. Nếu quên sẽ không có cách khôi phục, vì vậy hãy lưu mật khẩu cẩn thận.",
      "password-label": "Mật khẩu Instance"
    }
  },
  "event": {
    "title": "Event Logs",
    "description": "Xem toàn bộ thao tác và sự kiện diễn ra trên Instance này để theo dõi và giám sát.",
    "clear": "Xóa Event Logs",
    "table": {
      "type": "Loại Sự kiện",
      "user": "Người dùng",
      "occurred": "Thời điểm xảy ra"
    }
  },
  "privacy": {
    "title": "Quyền riêng tư & Xử lý Dữ liệu",
    "description": "Cấu hình cách các bên thứ ba được kết nối và AnythingLLM xử lý dữ liệu của bạn.",
    "anonymous": "Đã bật Telemetry ẩn danh"
  },
  "connectors": {
    "search-placeholder": "Tìm kiếm Data Connectors",
    "no-connectors": "Không tìm thấy Data Connector nào.",
    "obsidian": {
      "vault_location": "Đường dẫn Vault",
      "vault_description": "Chọn thư mục Obsidian Vault của bạn để import toàn bộ ghi chú và các liên kết.",
      "selected_files": "Tìm thấy {{count}} tệp Markdown",
      "importing": "Đang import Vault...",
      "import_vault": "Import Vault",
      "processing_time": "Quá trình này có thể mất một lúc tùy theo dung lượng Vault của bạn.",
      "vault_warning": "Để tránh xung đột, hãy đảm bảo Obsidian Vault của bạn hiện không được mở."
    },
    "github": {
      "name": "GitHub Repo",
      "description": "Import toàn bộ GitHub Repository công khai hoặc riêng tư chỉ với một cú nhấp chuột.",
      "URL": "URL GitHub Repo",
      "URL_explained": "URL của GitHub Repo bạn muốn thu thập dữ liệu.",
      "token": "GitHub Access Token",
      "optional": "tùy chọn",
      "token_explained": "Access Token giúp tránh bị giới hạn Rate Limit.",
      "token_explained_start": "Nếu không có ",
      "token_explained_link1": "Personal Access Token",
      "token_explained_middle": ", GitHub API có thể giới hạn số lượng tệp thu thập được do Rate Limit. Bạn có thể ",
      "token_explained_link2": "tạo Access Token tạm thời",
      "token_explained_end": " để tránh vấn đề này.",
      "ignores": "Bỏ qua tệp (File Ignores)",
      "git_ignore": "Danh sách theo định dạng .gitignore để bỏ qua các tệp cụ thể khi thu thập. Nhấn Enter sau mỗi mục muốn lưu.",
      "task_explained": "Sau khi hoàn tất, mọi tệp sẽ sẵn sàng để Embed vào Workspace trong trình chọn tài liệu.",
      "branch": "Branch bạn muốn thu thập tệp.",
      "branch_loading": "-- đang tải danh sách Branch --",
      "branch_explained": "Branch bạn muốn thu thập tệp.",
      "token_information": "Nếu không điền <b>GitHub Access Token</b>, Data Connector này chỉ thu thập được các tệp <b>cấp cao nhất (top-level)</b> của Repo do giới hạn Rate Limit của GitHub API công khai.",
      "token_personal": "Lấy Personal Access Token miễn phí bằng tài khoản GitHub tại đây."
    },
    "gitlab": {
      "name": "GitLab Repo",
      "description": "Import toàn bộ GitLab Repository công khai hoặc riêng tư chỉ với một cú nhấp chuột.",
      "URL": "URL GitLab Repo",
      "URL_explained": "URL của GitLab Repo bạn muốn thu thập dữ liệu.",
      "token": "GitLab Access Token",
      "optional": "tùy chọn",
      "token_description": "Chọn các mục bổ sung muốn lấy từ GitLab API.",
      "token_explained_start": "Nếu không có ",
      "token_explained_link1": "Personal Access Token",
      "token_explained_middle": ", GitLab API có thể giới hạn số lượng tệp thu thập được do Rate Limit. Bạn có thể ",
      "token_explained_link2": "tạo Access Token tạm thời",
      "token_explained_end": " để tránh vấn đề này.",
      "fetch_issues": "Lấy Issues dưới dạng Tài liệu",
      "ignores": "Bỏ qua tệp (File Ignores)",
      "git_ignore": "Danh sách theo định dạng .gitignore để bỏ qua các tệp cụ thể khi thu thập. Nhấn Enter sau mỗi mục muốn lưu.",
      "task_explained": "Sau khi hoàn tất, mọi tệp sẽ sẵn sàng để Embed vào Workspace trong trình chọn tài liệu.",
      "branch": "Branch bạn muốn thu thập tệp",
      "branch_loading": "-- đang tải danh sách Branch --",
      "branch_explained": "Branch bạn muốn thu thập tệp.",
      "token_information": "Nếu không điền <b>GitLab Access Token</b>, Data Connector này chỉ thu thập được các tệp <b>cấp cao nhất (top-level)</b> của Repo do giới hạn Rate Limit của GitLab API công khai.",
      "token_personal": "Lấy Personal Access Token miễn phí bằng tài khoản GitLab tại đây."
    },
    "gitea": {
      "name": "Gitea Repo",
      "description": "Import toàn bộ Repository công khai hoặc riêng tư từ bất kỳ Instance Gitea nào chỉ với một cú nhấp chuột.",
      "URL": "URL Gitea Repo",
      "URL_explained": "URL của Repo bạn muốn thu thập trên Instance Gitea — hỗ trợ cả bản tự lưu trữ (Self-hosted).",
      "token": "Gitea Access Token",
      "optional": "tùy chọn",
      "token_explained": "Access Token cần thiết để thu thập các Repo riêng tư hoặc Repo trên Instance yêu cầu xác thực.",
      "token_explained_start": "Nếu không có ",
      "token_explained_link1": "Access Token",
      "token_explained_end": ", chỉ các Repository được Instance Gitea mở công khai mới có thể thu thập.",
      "ignores": "Bỏ qua tệp (File Ignores)",
      "git_ignore": "Danh sách theo định dạng .gitignore để bỏ qua các tệp cụ thể khi thu thập. Nhấn Enter sau mỗi mục muốn lưu.",
      "task_explained": "Sau khi hoàn tất, mọi tệp sẽ sẵn sàng để Embed vào Workspace trong trình chọn tài liệu.",
      "branch": "Branch bạn muốn thu thập tệp.",
      "branch_loading": "-- đang tải danh sách Branch --",
      "branch_explained": "Branch bạn muốn thu thập tệp.",
      "token_information": "Nếu không điền <b>Gitea Access Token</b>, Data Connector này chỉ thu thập được tệp từ các Repository <b>cho phép đọc công khai</b> trên Instance Gitea của bạn."
    },
    "youtube": {
      "name": "YouTube Transcript",
      "description": "Import toàn bộ bản chép lời (Transcript) của video YouTube từ đường dẫn.",
      "URL": "URL Video YouTube",
      "URL_explained_start": "Nhập URL của bất kỳ video YouTube nào để lấy Transcript. Video phải có sẵn ",
      "URL_explained_link": "phụ đề (Closed Captions)",
      "URL_explained_end": ".",
      "task_explained": "Sau khi hoàn tất, Transcript sẽ sẵn sàng để Embed vào Workspace trong trình chọn tài liệu."
    },
    "website-depth": {
      "name": "Bulk Link Scraper",
      "description": "Thu thập nội dung một website và các liên kết con theo độ sâu chỉ định.",
      "URL": "URL Website",
      "URL_explained": "URL của website bạn muốn Scrape.",
      "depth": "Độ sâu Crawl (Crawl Depth)",
      "depth_explained": "Số tầng liên kết con (child-links) mà worker sẽ đi theo tính từ URL gốc.",
      "max_pages": "Số trang Tối đa",
      "max_pages_explained": "Số lượng liên kết tối đa sẽ Scrape.",
      "task_explained": "Sau khi hoàn tất, toàn bộ nội dung thu thập được sẽ sẵn sàng để Embed vào Workspace trong trình chọn tài liệu."
    },
    "confluence": {
      "name": "Confluence",
      "description": "Import toàn bộ trang Confluence chỉ với một cú nhấp chuột.",
      "deployment_type": "Loại triển khai Confluence",
      "deployment_type_explained": "Xác định Instance Confluence của bạn chạy trên Atlassian Cloud hay Self-hosted.",
      "base_url": "Confluence Base URL",
      "base_url_explained": "Đây là Base URL của Confluence Space của bạn.",
      "space_key": "Confluence Space Key",
      "space_key_explained": "Đây là Space Key của Instance Confluence sẽ được sử dụng. Thường bắt đầu bằng ~",
      "username": "Confluence Username",
      "username_explained": "Username Confluence của bạn",
      "auth_type": "Loại xác thực Confluence",
      "auth_type_explained": "Chọn phương thức xác thực để truy cập các trang Confluence của bạn.",
      "auth_type_username": "Username và Access Token",
      "auth_type_personal": "Personal Access Token",
      "token": "Confluence Access Token",
      "token_explained_start": "Bạn cần cung cấp Access Token để xác thực. Bạn có thể tạo Access Token",
      "token_explained_link": "tại đây",
      "token_desc": "Access Token dùng để xác thực",
      "pat_token": "Confluence Personal Access Token",
      "pat_token_explained": "Personal Access Token Confluence của bạn.",
      "bypass_ssl": "Bỏ qua xác thực chứng chỉ SSL (Bypass SSL)",
      "bypass_ssl_explained": "Bật tùy chọn này để bỏ qua kiểm tra chứng chỉ SSL đối với Instance Confluence Self-hosted dùng chứng chỉ tự ký (Self-signed).",
      "task_explained": "Sau khi hoàn tất, nội dung trang sẽ sẵn sàng để Embed vào Workspace trong trình chọn tài liệu."
    },
    "manage": {
      "documents": "Tài liệu",
      "data-connectors": "Data Connectors"
    },
    "directory": {
      "my-documents": "Tài liệu của tôi",
      "new-folder": "Thư mục Mới",
      "total-documents_one": "{{count}} tài liệu",
      "total-documents_other": "{{count}} tài liệu",
      "search-results_one": "{{count}} kết quả",
      "search-results_other": "{{count}} kết quả",
      "search-document": "Tìm kiếm tài liệu",
      "no-documents": "Chưa có Tài liệu",
      "move-workspace": "Chuyển vào Workspace",
      "delete-confirmation": "Bạn có chắc chắn muốn xóa các tệp và thư mục này không?\nThao tác này sẽ xóa chúng khỏi hệ thống và tự động gỡ khỏi mọi Workspace hiện có.\nHành động này không thể hoàn tác.",
      "removing-message": "Đang xóa {{count}} tài liệu và {{folderCount}} thư mục. Vui lòng đợi.",
      "move-success": "Đã chuyển thành công {{count}} tài liệu.",
      "no_docs": "Chưa có Tài liệu",
      "select_all": "Chọn Tất cả",
      "deselect_all": "Bỏ chọn Tất cả",
      "remove_selected": "Xóa mục đã chọn",
      "save_embed": "Lưu và Embed",
      "in-workspace": "Trong Workspace",
      "upload-files": "Tải lên tệp",
      "add-link": "Thêm liên kết",
      "selected-count_one": "Đã chọn {{count}}",
      "selected-count_other": "Đã chọn {{count}}",
      "move-to-folder": "Chuyển vào thư mục",
      "ready-to-embed_one": "{{count}} tệp sẵn sàng để Embed",
      "ready-to-embed_other": "{{count}} tệp sẵn sàng để Embed",
      "add-to-queue": "Thêm vào hàng đợi",
      "staged": "Sẵn sàng Embed",
      "pinned": "Đã Pin",
      "watching": "Đang Watch",
      "pin": "Pin vào Workspace",
      "unpin": "Bỏ Pin khỏi Workspace",
      "watch": "Theo dõi thay đổi (Watch)",
      "unwatch": "Dừng theo dõi thay đổi",
      "remove-from-workspace": "Gỡ khỏi Workspace"
    },
    "upload": {
      "processor-offline": "Document Processor không khả dụng",
      "processor-offline-desc": "Hiện không thể tải tệp lên vì Document Processor đang offline. Vui lòng thử lại sau.",
      "click-upload": "Nhấp để tải lên hoặc kéo thả tệp vào đây",
      "file-types": "hỗ trợ tệp văn bản, CSV, bảng tính, tệp âm thanh và nhiều định dạng khác!",
      "or-submit-link": "hoặc nhập đường dẫn",
      "placeholder-link": "https://example.com",
      "fetching": "Đang lấy dữ liệu...",
      "fetch-website": "Lấy nội dung Website",
      "privacy-notice": "Các tệp này sẽ được tải lên Document Processor chạy ngay trên Instance AnythingLLM này và không bị gửi hay chia sẻ cho bên thứ ba."
    },
    "pinning": {
      "what_pinning": "Pin tài liệu là gì?",
      "pin_explained_block1": "Khi bạn <b>Pin</b> một tài liệu trong AnythingLLM, toàn bộ nội dung tài liệu đó sẽ được đưa trực tiếp vào cửa sổ Prompt để LLM nắm trọn vẹn thông tin.",
      "pin_explained_block2": "Tính năng này hiệu quả nhất với các <b>Model có Context lớn</b> hoặc các tệp nhỏ nhưng mang tính cốt lõi cho Knowledge Base.",
      "pin_explained_block3": "Nếu câu trả lời mặc định từ AnythingLLM chưa như mong muốn, Pin tài liệu là cách nhanh nhất để nâng cao chất lượng câu trả lời chỉ với một cú nhấp chuột.",
      "accept": "Ok, đã hiểu"
    },
    "watching": {
      "what_watching": "Watch tài liệu dùng để làm gì?",
      "watch_explained_block1": "Khi bạn <b>Watch</b> một tài liệu trong AnythingLLM, hệ thống sẽ <i>tự động</i> đồng bộ lại nội dung từ nguồn gốc theo định kỳ và tự động cập nhật ở mọi Workspace đang dùng tệp đó.",
      "watch_explained_block2": "Tính năng này hiện hỗ trợ các nguồn dữ liệu trực tuyến và không áp dụng cho tệp tải lên thủ công.",
      "watch_explained_block3_start": "Bạn có thể quản lý các tài liệu đang được Watch trong giao diện Admin tại mục ",
      "watch_explained_block3_link": "Trình quản lý tệp",
      "watch_explained_block3_end": ".",
      "accept": "Ok, đã hiểu"
    }
  },
  "chat_window": {
    "loading_chat_history": "Đang tải lịch sử chat...",
    "loading_chat_recalling": "Đang truy xuất lại cuộc trò chuyện...",
    "loading_chat_remembering": "Đang nhớ lại nội dung đã trao đổi...",
    "attachments_processing": "Đang xử lý tệp đính kèm. Vui lòng đợi...",
    "generating_response": "Đang tạo phản hồi",
    "thought_in_progress": "Model đang suy nghĩ...",
    "thoughts": "Suy nghĩ (Thoughts)",
    "response_failed": "Không thể phản hồi tin nhắn.",
    "response_failed_reason": "Lý do: {{reason}}",
    "send_message": "Gửi tin nhắn",
    "attach_file": "Đính kèm tệp vào cuộc trò chuyện",
    "text_size": "Thay đổi cỡ chữ.",
    "export": "Xuất cuộc trò chuyện dưới dạng...",
    "exporting": "Đang xuất...",
    "microphone": "Nhập Prompt bằng giọng nói.",
    "stt_unsupported": "Trình duyệt này không hỗ trợ truy cập micro.",
    "stt_mic_denied": "Không thể truy cập micro. Vui lòng cấp quyền và thử lại.",
    "stt_transcription_failed": "Transcription thất bại: {{error}}",
    "send": "Gửi Prompt đến Workspace",
    "tts_speak_message": "TTS Đọc tin nhắn",
    "copy": "Sao chép",
    "regenerate": "Tạo lại",
    "regenerate_response": "Tạo lại phản hồi",
    "good_response": "Phản hồi tốt",
    "more_actions": "Thêm thao tác",
    "sources": "Nguồn tham khảo",
    "source_count_one": "{{count}} nguồn tham khảo",
    "source_count_other": "{{count}} nguồn tham khảo",
    "document": "Tài liệu",
    "similarity_match": "độ khớp",
    "fork": "Fork",
    "delete": "Xóa",
    "cancel": "Hủy",
    "submit": "Gửi",
    "edit_prompt": "Chỉnh sửa Prompt",
    "edit_response": "Chỉnh sửa phản hồi",
    "edit_info_user": "\"Gửi\" sẽ tạo lại phản hồi của AI. \"Lưu\" chỉ cập nhật nội dung tin nhắn của bạn.",
    "edit_info_assistant": "Các thay đổi của bạn sẽ được lưu trực tiếp vào phản hồi này.",
    "see_less": "Thu gọn",
    "see_more": "Xem thêm",
    "preset_reset_description": "Xóa lịch sử trò chuyện hiện tại và bắt đầu cuộc trò chuyện mới",
    "preset_img_description": "Tạo hình ảnh từ mô tả văn bản (Text Prompt)",
    "add_new_preset": " Thêm Preset Mới",
    "add_new": "Thêm mới",
    "edit": "Chỉnh sửa",
    "publish": "Đăng tải (Publish)",
    "stop_generating": "Dừng tạo phản hồi",
    "command": "Command",
    "your_command": "lenh-cua-ban",
    "placeholder_prompt": "Đây là nội dung sẽ được chèn vào phía trước Prompt của bạn.",
    "description": "Mô tả",
    "placeholder_description": "Phản hồi bằng một bài thơ về LLM.",
    "save": "Lưu",
    "small": "Nhỏ",
    "normal": "Bình thường",
    "large": "Lớn",
    "tools": "Tools",
    "text_size_label": "Cỡ chữ",
    "select_model": "Chọn Model",
    "slash_commands": "Slash Commands",
    "agent_skills": "Agent Skills",
    "manage_agent_skills": "Quản lý Agent Skills",
    "app_integrations": "Tích hợp Ứng dụng",
    "custom_skills": "Custom Skills",
    "agent_flows": "Agent Flows",
    "sub_skills": "Sub-skills",
    "no_tools_found": "Không tìm thấy tool nào phù hợp",
    "loading_mcp_servers": "Đang tải MCP Servers...",
    "start_agent_session": "Bắt đầu Agent Session",
    "agent_skills_disabled_in_session": "Không thể thay đổi skills khi đang trong Agent Session. Hãy dùng lệnh /exit để kết thúc phiên trước.",
    "use_agent_session_to_use_tools": "Bạn có thể sử dụng tools trong khung chat bằng cách bắt đầu một Agent Session với '@agent' ở đầu Prompt.",
    "workspace_llm_manager": {
      "search": "Tìm kiếm",
      "loading_workspace_settings": "Đang tải cài đặt Workspace...",
      "available_models": "Các Model khả dụng cho {{provider}}",
      "available_models_description": "Chọn một Model để sử dụng cho Workspace này.",
      "save": "Sử dụng Model này",
      "saving": "Đang đặt Model làm mặc định cho Workspace...",
      "missing_credentials": "Provider này đang thiếu thông tin xác thực!",
      "missing_credentials_description": "Thiết lập ngay"
    },
    "agent_invocation": {
      "model_wants_to_call": "Model muốn gọi",
      "approve": "Chấp thuận",
      "reject": "Từ chối",
      "always_allow": "Luôn cho phép {{skillName}}",
      "tool_call_was_approved": "Lệnh gọi tool đã được chấp thuận",
      "tool_call_was_rejected": "Lệnh gọi tool đã bị từ chối",
      "clarifying_skip": "Để Agent tự quyết định",
      "clarifying_submit": "Gửi",
      "clarifying_skipped": "Bạn đã để Agent tự quyết định.",
      "clarifying_timeout": "Hết thời gian chờ phản hồi.",
      "clarifying_pagination": "{{current}} / {{total}}",
      "clarifying_prev_aria": "Câu hỏi trước",
      "clarifying_next_aria": "Câu hỏi tiếp theo",
      "clarifying_close_aria": "Đóng và bỏ qua",
      "clarifying_other": "Khác",
      "clarifying_other_placeholder": "Nhập câu trả lời của bạn",
      "batch_progress": "Đã trả lời {{answered}} / {{total}}",
      "batch_skip_this": "Bỏ qua",
      "batch_submit_all": "Gửi tất cả",
      "batch_next": "Tiếp theo",
      "answer_skipped": "[người dùng đã bỏ qua]",
      "email": {
        "send_title": "Gửi email",
        "reply_title": "Gửi phản hồi",
        "draft_title": "Tạo bản nháp",
        "draft_reply_title": "Tạo bản nháp trả lời",
        "update_draft_title": "Cập nhật bản nháp",
        "send_draft_title": "Gửi bản nháp",
        "via_provider": "qua {{provider}}",
        "to": "Đến:",
        "subject": "Tiêu đề:",
        "add_recipient": "Thêm người nhận",
        "remove_recipient": "Xóa {{email}}",
        "edit": "Chỉnh sửa",
        "done": "Xong",
        "deny": "Từ chối",
        "sent_to": "Đến {{recipients}}",
        "sent": "Đã gửi",
        "saved_to": "Đã lưu bản nháp · Đến {{recipients}}",
        "saved": "Đã lưu bản nháp",
        "attachment_one": "{{count}} tệp đính kèm",
        "attachment_other": "{{count}} tệp đính kèm",
        "not_sent_denied": "Chưa gửi · Agent đã bị từ chối",
        "not_sent_timeout": "Chưa gửi · quá thời gian phản hồi",
        "not_saved_denied": "Chưa lưu · Agent đã bị từ chối",
        "not_saved_timeout": "Chưa lưu · quá thời gian phản hồi",
        "show_preview": "Hiện email",
        "hide_preview": "Ẩn email"
      }
    },
    "memories": {
      "title": "Memories",
      "empty": "Chưa có Memory nào. Sau khi bạn tương tác với chatbot, hệ thống sẽ tự ghi nhớ thêm hoặc",
      "empty_cta": "tạo Memory mới",
      "tab_workspace": "Workspace",
      "tab_global": "Global",
      "toggle": {
        "label": "Bật cá nhân hóa (Personalization)",
        "description": "Cho phép trợ lý ghi nhớ thông tin về bạn hoặc Workspace này và sử dụng trong các cuộc hội thoại"
      },
      "auto_extraction": {
        "label": "Automatic Memories",
        "description": "Để trợ lý tự động trích xuất và tạo Memories chạy ngầm"
      },
      "menu": {
        "edit": "Chỉnh sửa",
        "delete": "Xóa",
        "move_to_global": "Chuyển sang Global",
        "move_to_workspace": "Chuyển sang Workspace"
      },
      "modal": {
        "create_title": "Tạo Memory",
        "edit_title": "Chỉnh sửa Memory",
        "create_description": "Mỗi Memory nên là một câu ngắn gọn, súc tích. Ví dụ: \"Người dùng thích Python hơn JavaScript\"",
        "edit_description": "Cập nhật nội dung của Memory này.",
        "label": "Memory",
        "placeholder": "ví dụ: Tên người dùng là Joe, làm việc trên AnythingLLM, v.v.",
        "create": "Tạo",
        "save": "Lưu",
        "cancel": "Hủy"
      }
    },
    "leave_generating": {
      "title": "Dừng tạo phản hồi?",
      "description": "Bạn sắp rời khỏi cuộc trò chuyện này; việc này sẽ dừng quá trình tạo phản hồi của Model và không thể khôi phục.",
      "cancel": "Hủy",
      "confirm": "Tiếp tục"
    }
  },
  "profile_settings": {
    "edit_account": "Chỉnh sửa Tài khoản",
    "profile_picture": "Ảnh đại diện",
    "remove_profile_picture": "Xóa Ảnh đại diện",
    "username": "Username",
    "new_password": "Mật khẩu Mới",
    "password_description": "Mật khẩu phải dài ít nhất 8 ký tự",
    "cancel": "Hủy",
    "update_account": "Cập nhật Tài khoản",
    "theme": "Tùy chọn Theme",
    "language": "Ngôn ngữ ưu tiên",
    "failed_upload": "Không thể tải lên ảnh đại diện: {{error}}",
    "upload_success": "Đã tải lên ảnh đại diện.",
    "failed_remove": "Không thể xóa ảnh đại diện: {{error}}",
    "profile_updated": "Đã cập nhật hồ sơ.",
    "failed_update_user": "Không thể cập nhật người dùng: {{error}}",
    "account": "Tài khoản",
    "support": "Hỗ trợ",
    "signout": "Đăng xuất"
  },
  "keyboard-shortcuts": {
    "title": "Phím tắt (Keyboard Shortcuts)",
    "shortcuts": {
      "settings": "Mở Settings",
      "workspaceSettings": "Mở Cài đặt Workspace Hiện tại",
      "home": "Về Trang chủ",
      "workspaces": "Quản lý Workspaces",
      "apiKeys": "Cài đặt API Keys",
      "llmPreferences": "Tùy chọn LLM",
      "chatSettings": "Cài đặt Chat",
      "help": "Hiện bảng hướng dẫn phím tắt",
      "showLLMSelector": "Mở Bộ chọn LLM của Workspace"
    }
  },
  "community_hub": {
    "publish": {
      "system_prompt": {
        "success_title": "Thành công!",
        "success_description": "System Prompt của bạn đã được đăng lên Community Hub!",
        "success_thank_you": "Cảm ơn bạn đã chia sẻ với Cộng đồng!",
        "view_on_hub": "Xem trên Community Hub",
        "modal_title": "Đăng System Prompt",
        "name_label": "Tên",
        "name_description": "Tên hiển thị của System Prompt của bạn.",
        "name_placeholder": "System Prompt của tôi",
        "description_label": "Mô tả",
        "description_description": "Mô tả mục đích sử dụng cho System Prompt của bạn.",
        "tags_label": "Tags",
        "tags_description": "Tags giúp gắn nhãn System Prompt để dễ tìm kiếm hơn. Tối đa 5 tags, mỗi tag tối đa 20 ký tự.",
        "tags_placeholder": "Nhập rồi nhấn Enter để thêm tags",
        "visibility_label": "Quyền hiển thị",
        "public_description": "System Prompt công khai sẽ hiển thị cho mọi người.",
        "private_description": "System Prompt riêng tư chỉ hiển thị với riêng bạn.",
        "publish_button": "Đăng lên Community Hub",
        "submitting": "Đang đăng...",
        "prompt_label": "Prompt",
        "prompt_description": "Đây là nội dung System Prompt thực tế dùng để hướng dẫn LLM.",
        "prompt_placeholder": "Nhập System Prompt của bạn tại đây..."
      },
      "agent_flow": {
        "success_title": "Thành công!",
        "success_description": "Agent Flow của bạn đã được đăng lên Community Hub!",
        "success_thank_you": "Cảm ơn bạn đã chia sẻ với Cộng đồng!",
        "view_on_hub": "Xem trên Community Hub",
        "modal_title": "Đăng Agent Flow",
        "name_label": "Tên",
        "name_description": "Tên hiển thị của Agent Flow của bạn.",
        "name_placeholder": "Agent Flow của tôi",
        "description_label": "Mô tả",
        "description_description": "Mô tả mục đích sử dụng cho Agent Flow của bạn.",
        "tags_label": "Tags",
        "tags_description": "Tags giúp gắn nhãn Agent Flow để dễ tìm kiếm hơn. Tối đa 5 tags, mỗi tag tối đa 20 ký tự.",
        "tags_placeholder": "Nhập rồi nhấn Enter để thêm tags",
        "visibility_label": "Quyền hiển thị",
        "submitting": "Đang đăng...",
        "submit": "Đăng lên Community Hub",
        "privacy_note": "Agent Flows luôn được tải lên ở chế độ riêng tư để bảo vệ dữ liệu nhạy cảm. Bạn có thể đổi quyền hiển thị trên Community Hub sau khi đăng. Vui lòng kiểm tra kỹ để đảm bảo không chứa thông tin nhạy cảm trước khi đăng."
      },
      "slash_command": {
        "success_title": "Thành công!",
        "success_description": "Slash Command của bạn đã được đăng lên Community Hub!",
        "success_thank_you": "Cảm ơn bạn đã chia sẻ với Cộng đồng!",
        "view_on_hub": "Xem trên Community Hub",
        "modal_title": "Đăng Slash Command",
        "name_label": "Tên",
        "name_description": "Tên hiển thị của Slash Command của bạn.",
        "name_placeholder": "Slash Command của tôi",
        "description_label": "Mô tả",
        "description_description": "Mô tả mục đích sử dụng cho Slash Command của bạn.",
        "tags_label": "Tags",
        "tags_description": "Tags giúp gắn nhãn Slash Command để dễ tìm kiếm hơn. Tối đa 5 tags, mỗi tag tối đa 20 ký tự.",
        "tags_placeholder": "Nhập rồi nhấn Enter để thêm tags",
        "visibility_label": "Quyền hiển thị",
        "public_description": "Slash Command công khai hiển thị cho mọi người.",
        "private_description": "Slash Command riêng tư chỉ hiển thị với riêng bạn.",
        "publish_button": "Đăng lên Community Hub",
        "submitting": "Đang đăng...",
        "prompt_label": "Prompt",
        "prompt_description": "Đây là nội dung Prompt sẽ được dùng khi kích hoạt Slash Command.",
        "prompt_placeholder": "Nhập Prompt của bạn tại đây..."
      },
      "generic": {
        "unauthenticated": {
          "title": "Yêu cầu Xác thực",
          "description": "Bạn cần đăng nhập/xác thực với AnythingLLM Community Hub trước khi đăng nội dung.",
          "button": "Kết nối Community Hub"
        }
      }
    }
  },
  "scheduledJobs": {
    "title": "Scheduled Jobs",
    "enableNotifications": "Bật thông báo trình duyệt cho kết quả Job",
    "description": "Tạo các tác vụ AI chạy định kỳ theo lịch. Mỗi Job sẽ chạy một Prompt cùng các tool tùy chọn và lưu lại kết quả để bạn xem xét.",
    "newJob": "Tạo Job Mới",
    "loading": "Đang tải...",
    "emptyTitle": "Chưa có Scheduled Job nào",
    "emptySubtitle": "Hãy tạo một Job để bắt đầu.",
    "table": {
      "name": "Tên",
      "schedule": "Lịch chạy (Schedule)",
      "status": "Trạng thái",
      "lastRun": "Lần chạy gần nhất",
      "nextRun": "Lần chạy tiếp theo",
      "actions": "Thao tác"
    },
    "confirmDelete": "Bạn có chắc chắn muốn xóa Scheduled Job này không?",
    "status": {
      "completed": "Hoàn thành",
      "failed": "Thất bại",
      "timed_out": "Hết thời gian (Timed out)",
      "running": "Đang chạy",
      "queued": "Đang chờ (Queued)"
    },
    "toast": {
      "deleted": "Đã xóa Job",
      "triggered": "Đã kích hoạt chạy Job thành công",
      "triggerFailed": "Không thể kích hoạt chạy Job",
      "triggerSkipped": "Job này hiện đã có một lượt đang chạy",
      "killed": "Đã dừng Job thành công",
      "killFailed": "Không thể dừng Job"
    },
    "row": {
      "neverRun": "Chưa từng chạy",
      "viewRuns": "Xem lịch sử chạy",
      "runNow": "Chạy ngay",
      "enable": "Bật",
      "disable": "Tắt",
      "edit": "Chỉnh sửa",
      "delete": "Xóa"
    },
    "modal": {
      "titleEdit": "Chỉnh sửa Scheduled Job",
      "titleNew": "Tạo Scheduled Job Mới",
      "nameLabel": "Tên",
      "namePlaceholder": "ví dụ: Tổng hợp tin tức hàng ngày",
      "promptLabel": "Prompt",
      "promptPlaceholder": "Câu lệnh sẽ chạy trong mỗi lần thực thi...",
      "scheduleLabel": "Lịch chạy (Schedule)",
      "modeBuilder": "Builder",
      "modeCustom": "Tùy chỉnh (Cron)",
      "cronPlaceholder": "Biểu thức Cron (ví dụ: 0 9 * * *)",
      "currentSchedule": "Lịch chạy hiện tại:",
      "toolsLabel": "Tools (Tùy chọn)",
      "toolsDescription": "Chọn các Agent tools mà Job này được phép dùng. Nếu không chọn, Job sẽ chạy mà không dùng tool nào.",
      "toolsSearch": "Tìm kiếm",
      "toolsNoResults": "Không có tool nào khớp",
      "required": "Bắt buộc",
      "requiredFieldsBanner": "Vui lòng điền đầy đủ các trường bắt buộc để tạo Job.",
      "cancel": "Hủy",
      "saving": "Đang lưu...",
      "updateJob": "Cập nhật Job",
      "createJob": "Tạo Job",
      "jobUpdated": "Đã cập nhật Job",
      "jobCreated": "Đã tạo Job"
    },
    "builder": {
      "fallbackWarning": "Biểu thức này không thể chỉnh sửa bằng giao diện trực quan. Hãy chuyển sang Custom để giữ nguyên, hoặc thay đổi bên dưới để ghi đè.",
      "run": "Chạy",
      "frequency": {
        "minute": "mỗi phút",
        "hour": "hàng giờ",
        "day": "hàng ngày",
        "week": "hàng tuần",
        "month": "hàng tháng"
      },
      "every": "Mỗi",
      "minuteOne": "1 phút",
      "minuteOther": "{{count}} phút",
      "atMinute": "Vào phút thứ",
      "pastEveryHour": "mỗi giờ",
      "at": "Lúc",
      "on": "Vào",
      "onDay": "Vào ngày",
      "ofEveryMonth": "hàng tháng",
      "weekdays": {
        "sun": "CN",
        "mon": "T2",
        "tue": "T3",
        "wed": "T4",
        "thu": "T5",
        "fri": "T6",
        "sat": "T7"
      }
    },
    "runHistory": {
      "back": "Quay lại danh sách Jobs",
      "title": "Lịch sử chạy: {{name}}",
      "schedule": "Lịch chạy:",
      "emptyTitle": "Chưa có lượt chạy nào cho Job này",
      "emptySubtitle": "Hãy chạy Job ngay bây giờ để xem kết quả.",
      "runNow": "Chạy ngay",
      "stopJob": "Dừng Job",
      "table": {
        "status": "Trạng thái",
        "started": "Bắt đầu",
        "duration": "Thời lượng",
        "error": "Lỗi"
      }
    },
    "runDetail": {
      "loading": "Đang tải chi tiết lượt chạy...",
      "notFound": "Không tìm thấy lượt chạy.",
      "back": "Quay lại",
      "unknownJob": "Job không xác định",
      "runHeading": "{{name}} — Lượt chạy #{{id}}",
      "duration": "Thời lượng: {{value}}",
      "continueInThread": "Tiếp tục trong Chat",
      "creating": "Đang tạo...",
      "threadFailed": "Không thể tạo Thread",
      "stopJob": "Dừng Job",
      "killing": "Đang dừng...",
      "sections": {
        "prompt": "Prompt",
        "error": "Lỗi",
        "thinking": "Thoughts ({{count}})",
        "toolCalls": "Tool Calls ({{count}})",
        "files": "Tệp ({{count}})",
        "response": "Phản hồi",
        "metrics": "Metrics"
      },
      "metrics": {
        "promptTokens": "Prompt tokens:",
        "completionTokens": "Completion tokens:"
      }
    },
    "toolCall": {
      "arguments": "Arguments:",
      "showResult": "Hiện kết quả",
      "hideResult": "Ẩn kết quả"
    },
    "file": {
      "unknown": "Tệp không xác định",
      "download": "Tải xuống",
      "downloadFailed": "Không thể tải xuống tệp",
      "types": {
        "powerpoint": "PowerPoint",
        "pdf": "Tài liệu PDF",
        "word": "Tài liệu Word",
        "spreadsheet": "Bảng tính",
        "generic": "Tệp"
      }
    }
  },
  knowledge_memory: {
    title: "Bộ nhớ Kiến thức",
    open_manager: "Mở trang quản lý Bộ nhớ Kiến thức",
    refresh: "Làm mới Tài liệu kiến thức",
    close: "Đóng Bộ nhớ Kiến thức",
    search_placeholder: "Tìm kiếm kiến thức...",
    loading: "Đang tải kiến thức...",
    empty_hint: "Chưa có kiến thức nào. Dùng /learn trong chat để dạy Workspace này.",
    status_all: "Tất cả",
    status_confirmed: "Đã xác nhận",
    status_proposed: "Đề xuất",
    status_superseded: "Đã thay thế",
    toggle_review_queue: "Mở nhanh Hàng đợi duyệt",
    quick_review_title: "Hàng đợi duyệt",
    hide: "Ẩn",
    accept_evolution: "Chấp nhận cập nhật",
    keep_both: "Giữ cả hai",
    reject: "Từ chối",
    review_resolved: "Đã xử lý mục duyệt.",
    run_in_progress: "Đang phân tích nội dung học...",
    run_completed: "Đã học {{count}} kiến thức mới.",
    run_failed: "Phân tích thất bại.",
    retry: "Thử lại",
    dismiss: "Đóng",
    remember_message_tooltip: "Lưu tin nhắn này vào Bộ nhớ Kiến thức của Workspace",
    remember_message_aria: "Ghi nhớ tin nhắn này",
    saved_raw_input: "Đã lưu đầu vào thô (#{{id}}) vào Bộ nhớ Kiến thức để phân tích.",
    save_failed: "Không thể lưu vào Bộ nhớ Kiến thức: {{error}}",
  },
  "knowledge_memory": {
    "title": "Bộ nhớ Kiến thức",
    "open_manager": "Mở trang quản lý Bộ nhớ Kiến thức",
    "refresh": "Làm mới Tài liệu kiến thức",
    "close": "Đóng Bộ nhớ Kiến thức",
    "search_placeholder": "Tìm kiếm kiến thức...",
    "loading": "Đang tải kiến thức...",
    "empty_hint": "Chưa có kiến thức nào. Dùng /learn trong chat để dạy Workspace này.",
    "status_all": "Tất cả",
    "status_confirmed": "Đã xác nhận",
    "status_proposed": "Đề xuất",
    "status_superseded": "Đã thay thế",
    "toggle_review_queue": "Mở nhanh Hàng đợi duyệt",
    "quick_review_title": "Hàng đợi duyệt",
    "hide": "Ẩn",
    "accept_evolution": "Chấp nhận cập nhật",
    "keep_both": "Giữ cả hai",
    "reject": "Từ chối",
    "review_resolved": "Đã xử lý mục duyệt.",
    "run_in_progress": "Đang phân tích nội dung học...",
    "run_completed": "Đã học {{count}} kiến thức mới.",
    "run_failed": "Phân tích thất bại.",
    "retry": "Thử lại",
    "dismiss": "Đóng",
    "remember_message_tooltip": "Lưu tin nhắn này vào Bộ nhớ Kiến thức của Workspace",
    "remember_message_aria": "Ghi nhớ tin nhắn này",
    "saved_raw_input": "Đã lưu đầu vào thô (#{{id}}) vào Bộ nhớ Kiến thức để phân tích.",
    "save_failed": "Không thể lưu vào Bộ nhớ Kiến thức: {{error}}"
  }
}

export default TRANSLATIONS;