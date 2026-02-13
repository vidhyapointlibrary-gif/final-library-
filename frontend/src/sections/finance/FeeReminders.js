import React, { useState, useEffect } from 'react';
import { 
  Bell, 
  Send, 
  Users, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle,
  Mail,
  MessageSquare,
  RefreshCw,
  ChevronRight,
  IndianRupee,
  Clock,
  Loader2
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import { feeReminderAPI } from '../../services/api';

const FeeReminders = ({ onBack }) => {
  const [stats, setStats] = useState(null);
  const [overdueStudents, setOverdueStudents] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [activeTab, setActiveTab] = useState('overdue'); // 'overdue' | 'history'

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [statsData, overdueData, remindersData] = await Promise.all([
        feeReminderAPI.getStats(),
        feeReminderAPI.getOverdueStudents(),
        feeReminderAPI.getAll()
      ]);
      setStats(statsData);
      setOverdueStudents(overdueData.students || []);
      setReminders(remindersData || []);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateReminders = async (autoSend = false) => {
    setGenerating(true);
    try {
      const result = await feeReminderAPI.generateForOverdue('email', autoSend);
      alert(result.message);
      await loadData();
    } catch (error) {
      console.error('Error generating reminders:', error);
      alert('Failed to generate reminders');
    } finally {
      setGenerating(false);
    }
  };

  const handleSendReminder = async (reminderId) => {
    setSending(true);
    try {
      const result = await feeReminderAPI.send(reminderId);
      alert(result.message);
      await loadData();
    } catch (error) {
      console.error('Error sending reminder:', error);
      alert('Failed to send reminder');
    } finally {
      setSending(false);
    }
  };

  const handleSendToSelected = async () => {
    if (selectedStudents.length === 0) {
      alert('Please select students to send reminders');
      return;
    }
    
    setSending(true);
    try {
      // Create reminders for selected students
      for (const student of selectedStudents) {
        await feeReminderAPI.create({
          studentId: student.studentId,
          studentName: student.name,
          studentPhone: student.phone,
          studentEmail: student.email,
          amountDue: student.amountDue,
          reminderType: 'email'
        });
      }
      
      // Generate and send
      const result = await feeReminderAPI.generateForOverdue('email', true);
      alert(`Sent reminders to ${selectedStudents.length} students`);
      setSelectedStudents([]);
      await loadData();
    } catch (error) {
      console.error('Error sending reminders:', error);
      alert('Failed to send reminders');
    } finally {
      setSending(false);
    }
  };

  const toggleStudentSelection = (student) => {
    setSelectedStudents(prev => {
      const exists = prev.find(s => s.studentId === student.studentId);
      if (exists) {
        return prev.filter(s => s.studentId !== student.studentId);
      }
      return [...prev, student];
    });
  };

  const selectAllStudents = () => {
    if (selectedStudents.length === overdueStudents.length) {
      setSelectedStudents([]);
    } else {
      setSelectedStudents([...overdueStudents]);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'sent':
        return <Badge className="bg-green-100 text-green-800"><CheckCircle2 className="w-3 h-3 mr-1" />Sent</Badge>;
      case 'pending':
        return <Badge className="bg-yellow-100 text-yellow-800"><Clock className="w-3 h-3 mr-1" />Pending</Badge>;
      case 'failed':
        return <Badge className="bg-red-100 text-red-800"><XCircle className="w-3 h-3 mr-1" />Failed</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const getFeeStatusBadge = (status) => {
    switch (status) {
      case 'Overdue':
        return <Badge className="bg-red-100 text-red-800">Overdue</Badge>;
      case 'Pending':
        return <Badge className="bg-yellow-100 text-yellow-800">Pending</Badge>;
      case 'Partial':
        return <Badge className="bg-orange-100 text-orange-800">Partial</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6" data-testid="fee-reminders-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          {onBack && (
            <Button variant="ghost" onClick={onBack} data-testid="back-button">
              <ChevronRight className="w-4 h-4 rotate-180" />
            </Button>
          )}
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Fee Reminders</h1>
            <p className="text-gray-500">Send payment reminders to students with pending dues</p>
          </div>
        </div>
        <Button 
          onClick={loadData} 
          variant="outline"
          data-testid="refresh-button"
        >
          <RefreshCw className="w-4 h-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-orange-50 to-orange-100 border-orange-200">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-orange-600 font-medium">Overdue Students</p>
                <p className="text-3xl font-bold text-orange-700">{stats?.overdueStudents || 0}</p>
              </div>
              <Users className="w-10 h-10 text-orange-500 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-red-50 to-red-100 border-red-200">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-red-600 font-medium">Total Amount Due</p>
                <p className="text-3xl font-bold text-red-700">₹{(stats?.totalAmountDue || 0).toLocaleString()}</p>
              </div>
              <IndianRupee className="w-10 h-10 text-red-500 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-green-600 font-medium">Reminders Sent</p>
                <p className="text-3xl font-bold text-green-700">{stats?.sent || 0}</p>
              </div>
              <CheckCircle2 className="w-10 h-10 text-green-500 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-blue-600 font-medium">Sent Today</p>
                <p className="text-3xl font-bold text-blue-700">{stats?.sentToday || 0}</p>
              </div>
              <Bell className="w-10 h-10 text-blue-500 opacity-50" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b">
        <button
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === 'overdue' 
              ? 'text-orange-600 border-b-2 border-orange-600' 
              : 'text-gray-500 hover:text-gray-700'
          }`}
          onClick={() => setActiveTab('overdue')}
          data-testid="tab-overdue"
        >
          <Users className="w-4 h-4 inline mr-2" />
          Overdue Students ({overdueStudents.length})
        </button>
        <button
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === 'history' 
              ? 'text-orange-600 border-b-2 border-orange-600' 
              : 'text-gray-500 hover:text-gray-700'
          }`}
          onClick={() => setActiveTab('history')}
          data-testid="tab-history"
        >
          <Clock className="w-4 h-4 inline mr-2" />
          Reminder History ({reminders.length})
        </button>
      </div>

      {/* Overdue Students Tab */}
      {activeTab === 'overdue' && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Students with Pending Dues</CardTitle>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={selectAllStudents}
                data-testid="select-all-button"
              >
                {selectedStudents.length === overdueStudents.length ? 'Deselect All' : 'Select All'}
              </Button>
              <Button
                onClick={() => handleGenerateReminders(true)}
                disabled={generating || overdueStudents.length === 0}
                className="bg-orange-500 hover:bg-orange-600"
                data-testid="send-all-reminders-button"
              >
                {generating ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Send className="w-4 h-4 mr-2" />
                )}
                Send to All ({overdueStudents.length})
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {overdueStudents.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <CheckCircle2 className="w-16 h-16 mx-auto mb-4 text-green-300" />
                <p className="text-lg font-medium">All Clear!</p>
                <p>No students with pending dues at the moment.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {overdueStudents.map((student) => (
                  <div
                    key={student.studentId}
                    className={`flex items-center justify-between p-4 rounded-lg border transition-colors ${
                      selectedStudents.find(s => s.studentId === student.studentId)
                        ? 'bg-orange-50 border-orange-300'
                        : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                    }`}
                    data-testid={`student-row-${student.studentId}`}
                  >
                    <div className="flex items-center gap-4">
                      <input
                        type="checkbox"
                        checked={!!selectedStudents.find(s => s.studentId === student.studentId)}
                        onChange={() => toggleStudentSelection(student)}
                        className="w-5 h-5 rounded border-gray-300 text-orange-500 focus:ring-orange-500"
                      />
                      <div>
                        <p className="font-medium text-gray-900">{student.name}</p>
                        <p className="text-sm text-gray-500">
                          {student.rollNo} • {student.phone || 'No phone'} • {student.email || 'No email'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="font-bold text-red-600">₹{student.amountDue.toLocaleString()}</p>
                        {getFeeStatusBadge(student.feesStatus)}
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          feeReminderAPI.create({
                            studentId: student.studentId,
                            studentName: student.name,
                            studentPhone: student.phone,
                            studentEmail: student.email,
                            amountDue: student.amountDue,
                            reminderType: 'email'
                          }).then(() => {
                            alert(`Reminder created for ${student.name}`);
                            loadData();
                          });
                        }}
                        data-testid={`send-reminder-${student.studentId}`}
                      >
                        <Mail className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Reminder History Tab */}
      {activeTab === 'history' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Reminder History</CardTitle>
          </CardHeader>
          <CardContent>
            {reminders.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <Bell className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                <p className="text-lg font-medium">No Reminders Yet</p>
                <p>Start by sending reminders to students with pending dues.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {reminders.map((reminder) => (
                  <div
                    key={reminder.id}
                    className="flex items-center justify-between p-4 rounded-lg bg-gray-50 border"
                    data-testid={`reminder-row-${reminder.id}`}
                  >
                    <div className="flex items-center gap-4">
                      <div className={`p-2 rounded-full ${
                        reminder.status === 'sent' ? 'bg-green-100' :
                        reminder.status === 'failed' ? 'bg-red-100' : 'bg-yellow-100'
                      }`}>
                        {reminder.reminderType === 'email' ? (
                          <Mail className={`w-5 h-5 ${
                            reminder.status === 'sent' ? 'text-green-600' :
                            reminder.status === 'failed' ? 'text-red-600' : 'text-yellow-600'
                          }`} />
                        ) : (
                          <MessageSquare className={`w-5 h-5 ${
                            reminder.status === 'sent' ? 'text-green-600' :
                            reminder.status === 'failed' ? 'text-red-600' : 'text-yellow-600'
                          }`} />
                        )}
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">{reminder.studentName}</p>
                        <p className="text-sm text-gray-500">
                          Amount: ₹{reminder.amountDue.toLocaleString()} • 
                          {reminder.sentAt ? ` Sent: ${new Date(reminder.sentAt).toLocaleDateString()}` : ' Not sent yet'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {getStatusBadge(reminder.status)}
                      {reminder.status === 'pending' && (
                        <Button
                          size="sm"
                          onClick={() => handleSendReminder(reminder.id)}
                          disabled={sending}
                          className="bg-orange-500 hover:bg-orange-600"
                          data-testid={`send-pending-${reminder.id}`}
                        >
                          <Send className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Quick Actions */}
      <Card className="bg-gradient-to-r from-orange-500 to-amber-500 text-white">
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xl font-bold">Quick Actions</h3>
              <p className="text-orange-100">Generate and send reminders with one click</p>
            </div>
            <div className="flex gap-3">
              <Button 
                variant="secondary"
                onClick={() => handleGenerateReminders(false)}
                disabled={generating}
                data-testid="generate-reminders-button"
              >
                {generating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Bell className="w-4 h-4 mr-2" />}
                Generate Reminders
              </Button>
              <Button 
                className="bg-white text-orange-600 hover:bg-orange-50"
                onClick={() => handleGenerateReminders(true)}
                disabled={generating}
                data-testid="generate-and-send-button"
              >
                {generating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
                Generate & Send All
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default FeeReminders;
